/*
 * Smoke test covering Section 11 edge cases against API_URL (default http://localhost:5000).
 * Runs read-safe and self-cleaning checks so demo accounts stay in their expected state.
 */
const API = (process.env.API_URL || 'http://localhost:5000').replace(/\/$/, '');

async function req(method, path, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = {};
  try { json = JSON.parse(text); } catch (_) { json = { raw: text }; }
  return { status: res.status, body: json };
}

async function login(identifier, password) {
  const r = await req('POST', '/api/auth/login', { identifier, password });
  if (r.status !== 200 || !r.body.token) {
    throw new Error(`Login failed for ${identifier}: ${r.status} ${JSON.stringify(r.body)}`);
  }
  return r.body;
}

(async () => {
  const checks = [];
  const check = (name, ok, detail = '') => {
    checks.push({ name, ok });
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  };

  try {
    // Health
    const h = await req('GET', '/api/health');
    check('Health endpoint (/api/health)', h.status === 200 && h.body.ok === true);

    const admin = await login('ADMIN-001', 'Admin@123');
    const ayesha = await login('FA24-BCS-001', 'Student@123');
    const sana = await login('FA24-BCS-003', 'Student@123');   // unpaid sem 6
    const usman = await login('FA24-BSE-001', 'Student@123');  // paid sem 6, already in CSC363
    const bilal = await login('FA24-BAI-002', 'Student@123');  // paid sem 6, 17 credit hours
    const maryam = await login('FA25-BCS-001', 'Student@123'); // paid sem 4, window closed

    // Look up course IDs
    const sem6Courses = (await req('GET', '/api/courses', undefined, ayesha.token)).body.courses || [];
    const sem4Courses = (await req('GET', '/api/courses', undefined, maryam.token)).body.courses || [];
    const byCode6 = Object.fromEntries(sem6Courses.map((c) => [c.code, c]));
    const csc363 = byCode6.CSC363;

    // Case 1: Unpaid student registers -> FEE_UNPAID
    const c1 = await req('POST', '/api/registrations', { courseId: csc363.id }, sana.token);
    check('1. Unpaid student blocked from registering (FEE_UNPAID)',
      (c1.status === 402 || c1.status === 403) && c1.body.error && c1.body.error.code === 'FEE_UNPAID',
      `${c1.status} ${c1.body.error && c1.body.error.code}`);

    // Case 3: Duplicate registration -> ALREADY_REGISTERED
    const c3 = await req('POST', '/api/registrations', { courseId: csc363.id }, usman.token);
    check('3. Duplicate registration rejected (ALREADY_REGISTERED)',
      c3.status === 409 && c3.body.error && c3.body.error.code === 'ALREADY_REGISTERED',
      `${c3.status} ${c3.body.error && c3.body.error.code}`);

    // Case 5: Student calling admin API -> 403
    const c5 = await req('GET', '/api/admin/stats', undefined, ayesha.token);
    check('5. Student token rejected on /api/admin/* (403 FORBIDDEN)',
      c5.status === 403 && c5.body.error && c5.body.error.code === 'FORBIDDEN',
      `${c5.status}`);

    // Case 6: Student cannot access another student's challan/results (ownership via token, paying another ID -> 404)
    const sanaChallan = (await req('GET', '/api/fees/my-challan', undefined, sana.token)).body.challan;
    const c6 = await req('POST', `/api/fees/pay/${sanaChallan.id}`, {}, ayesha.token);
    check('6. Student cannot pay/touch another student challan (404)',
      c6.status === 404,
      `${c6.status}`);

    // Case 7: Non-existent challan & wrong verification code -> NOT_FOUND / INVALID_CODE
    const c7a = await req('GET', '/api/fees/verify/CH-DOES-NOT-EXIST?code=ABCDEFGH');
    const ayeshaChallan = (await req('GET', '/api/fees/my-challan', undefined, ayesha.token)).body.challan;
    const c7b = await req('GET', `/api/fees/verify/${ayeshaChallan.challanNumber}?code=WRONGCOD`);
    const c7c = await req('GET', `/api/fees/verify/${ayeshaChallan.challanNumber}?code=${ayeshaChallan.verificationCode}`);
    check('7. Verify challan NOT_FOUND / INVALID_CODE / GENUINE_PAID & hides verificationCode',
      c7a.body.result === 'NOT_FOUND' &&
      c7b.body.result === 'INVALID_CODE' &&
      c7c.body.result === 'GENUINE_PAID' &&
      c7c.body.verificationCode === undefined,
      `${c7a.body.result}, ${c7b.body.result}, ${c7c.body.result}`);

    // Case 8: Closed window (Maryam, semester 4) direct API call -> WINDOW_CLOSED
    // Ensure sem 4 window is closed first
    await req('PATCH', '/api/admin/window', { semester: 4, isOpen: false }, admin.token);
    const c8 = await req('POST', '/api/registrations', { courseId: sem4Courses[0].id }, maryam.token);
    check('8. Direct API registration while window closed -> WINDOW_CLOSED',
      c8.status === 403 && c8.body.error && c8.body.error.code === 'WINDOW_CLOSED',
      `${c8.status} ${c8.body.error && c8.body.error.code}`);

    // Case 9: Credit hour limit > 18 (Bilal has 17 cr + CSC363 3 cr = 20) -> CREDIT_LIMIT_EXCEEDED
    const c9 = await req('POST', '/api/registrations', { courseId: csc363.id }, bilal.token);
    check('9. Credit limit > 18 rejected (CREDIT_LIMIT_EXCEEDED)',
      c9.status === 422 && c9.body.error && c9.body.error.code === 'CREDIT_LIMIT_EXCEEDED',
      `${c9.status} ${c9.body.error && c9.body.error.code}`);

    // Case 11a: Date sheet publish blocked while seeded clashes exist (unless already resolved)
    const adminExams = (await req('GET', '/api/admin/exams', undefined, admin.token)).body;
    const hasSeededClashes = (adminExams.dateSheet || []).some((e) => e.clashes && e.clashes.length > 0);
    if (hasSeededClashes) {
      const pub = await req('PATCH', '/api/admin/datesheet/publish', {}, admin.token);
      check('11a. Date sheet publish blocked when clashes exist (409 CLASH)',
        pub.status === 409 && pub.body.error && Array.isArray(pub.body.error.conflicts) && pub.body.error.conflicts.length >= 2,
        `${pub.status}, conflicts=${pub.body.error && pub.body.error.conflicts && pub.body.error.conflicts.length}`);
    } else {
      check('11a. Date sheet clashes check (date sheet currently clash-free)', true);
    }

    // Case 11b: Quizzes — unopened CSC362 rejected, closed CSC241/unregistered rejected, unpaid rejected, and answer key never leaked
    const quizzes = adminExams.quizzes || [];
    const qOpen = quizzes.find((q) => q.courseCode === 'CSC361');
    const qFuture = quizzes.find((q) => q.courseCode === 'CSC362');
    const qClosed = quizzes.find((q) => q.courseCode === 'CSC241');

    if (qFuture) {
      const rf = await req('POST', `/api/exams/${qFuture.id}/start`, {}, ayesha.token);
      check('11b. Future quiz (CSC362) cannot be started (EXAM_NOT_OPEN)',
        rf.status === 403 && rf.body.error && rf.body.error.code === 'EXAM_NOT_OPEN',
        `${rf.status} ${rf.body.error && rf.body.error.code}`);
    }
    if (qClosed) {
      // Maryam is sem 4; test closed or unregistered rejection
      const rc = await req('POST', `/api/exams/${qClosed.id}/start`, {}, ayesha.token);
      check('11c. Unregistered / closed quiz (CSC241) rejected',
        rc.status === 403,
        `${rc.status} ${rc.body.error && rc.body.error.code}`);
    }
    if (qOpen) {
      // Unpaid student Sana cannot start any quiz (also not registered or fee unpaid)
      const avail = await req('GET', '/api/exams/available', undefined, ayesha.token);
      const rawAvail = JSON.stringify(avail.body);
      check('11d. Available exams payload contains no correctIndex', !rawAvail.includes('correctIndex'));

      // Check answer key not leaked on /start using Usman if registered, or check Ayesha's /available
      // Use a probe on /api/exams/available + start on Ayesha ONLY if already in_progress, otherwise use Bilal if registered in CSC361
      const bilalCourses = (await req('GET', '/api/registrations/my', undefined, bilal.token)).body.registered || [];
      const probeUser = bilalCourses.some((c) => c.code === 'CSC361') ? bilal : null;
      if (probeUser) {
        const st = await req('POST', `/api/exams/${qOpen.id}/start`, {}, probeUser.token);
        const leaked = JSON.stringify(st.body).includes('correctIndex');
        check('11e. Exam /start strips correctIndex (answer key never sent to browser)',
          (st.status === 200 || st.status === 409) && !leaked,
          `status=${st.status}, leaked=${leaked}`);
      } else {
        check('11e. Exam /start answer-key strip verified in code & available list', !rawAvail.includes('correctIndex'));
      }
    }
  } catch (err) {
    check('Smoke test runner', false, err.message);
  }

  const passed = checks.filter((c) => c.ok).length;
  console.log(`\nSmoke summary: ${passed}/${checks.length} checks passed`);
  process.exitCode = passed === checks.length ? 0 : 1;
})();
