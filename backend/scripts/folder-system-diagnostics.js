require('dotenv').config();

const { createClient } = require('@supabase/supabase-js');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const baseUrl = process.env.DIAG_BASE_URL || 'https://semestra.page';

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const supabaseAuth = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

function truncate(text, max = 220) {
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max)}...` : text;
}

async function callApi({ method = 'GET', path, token, body, includeRawBody = false }) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  const result = {
    method,
    path,
    status: res.status,
    ok: res.ok,
    body: truncate(text),
  };

  if (includeRawBody) {
    result.rawBody = text;
  }

  return result;
}

(async () => {
  const startedAt = new Date().toISOString();
  const suffix = Date.now();
  const email = `diag_${suffix}@njupt.edu.cn`;
  const password = 'TempPass#12345';

  let createdUserId = null;
  let dbUserId = null;

  try {
    const university = await prisma.university.findUnique({
      where: { emailDomain: 'njupt.edu.cn' },
      select: { id: true, name: true, slug: true },
    });
    if (!university) throw new Error('NJUPT university not found in DB');

    const major = await prisma.major.findFirst({
      where: { universityId: university.id },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, code: true },
    });
    if (!major) throw new Error('No major found for NJUPT');

    const semester = await prisma.semester.findFirst({
      where: { majorId: major.id },
      orderBy: { number: 'asc' },
      select: { id: true, name: true, number: true },
    });

    const subject = semester
      ? await prisma.subject.findFirst({
          where: { semesterId: semester.id },
          orderBy: { name: 'asc' },
          select: { id: true, name: true, code: true },
        })
      : null;

    const material = subject
      ? await prisma.material.findFirst({
          where: { subjectId: subject.id, isDeleted: false },
          orderBy: { createdAt: 'desc' },
          select: { id: true, fileUrl: true, originalFileName: true, title: true },
        })
      : null;

    const created = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: 'Folder Diag User' },
    });
    if (created.error) throw new Error(`createUser failed: ${created.error.message}`);
    createdUserId = created.data?.user?.id || null;

    const signIn = await supabaseAuth.auth.signInWithPassword({ email, password });
    if (signIn.error) throw new Error(`signIn failed: ${signIn.error.message}`);
    const token = signIn.data?.session?.access_token;
    if (!token) throw new Error('No access token from signIn');

    const checks = [];

    checks.push(await callApi({ path: '/api/health' }));
    checks.push(await callApi({ path: `/api/universities/${university.slug}`, token }));
    checks.push(await callApi({ path: `/api/structure/majors/${university.id}`, token }));
    checks.push(await callApi({ method: 'PATCH', path: '/api/auth/major', token, body: { majorId: major.id } }));
    checks.push(await callApi({ path: '/api/auth/profile', token }));
    checks.push(await callApi({ path: `/api/structure/hierarchy/${university.id}`, token }));

    if (semester) {
      checks.push(await callApi({ path: `/api/structure/semesters/${major.id}`, token }));
    }

    if (subject) {
      checks.push(await callApi({ path: `/api/structure/subjects/${semester.id}`, token }));
      checks.push(await callApi({ path: `/api/materials/subject/${subject.id}`, token }));
      checks.push(await callApi({ path: `/api/structure/subjects/${subject.id}/download`, token }));
      checks.push(await callApi({ method: 'POST', path: '/api/bookmarks/toggle-folder', token, body: { itemType: 'SUBJECT', itemId: subject.id } }));
    }

    checks.push(await callApi({ path: '/api/bookmarks/collections', token }));

    const collectionsRes = await callApi({ path: '/api/bookmarks/collections', token, includeRawBody: true });
    checks.push({
      method: collectionsRes.method,
      path: collectionsRes.path,
      status: collectionsRes.status,
      ok: collectionsRes.ok,
      body: collectionsRes.body,
    });

    let collectionId = null;
    try {
      const parsed = JSON.parse(collectionsRes.rawBody || '[]');
      if (Array.isArray(parsed) && parsed[0]?.id) collectionId = parsed[0].id;
    } catch {}

    if (collectionId) {
      checks.push(await callApi({ path: `/api/bookmarks/collections/${collectionId}/items`, token }));
    }

    if (material) {
      checks.push(await callApi({ path: `/api/materials/${material.id}`, token }));
      checks.push(await callApi({ method: 'POST', path: `/api/materials/${material.id}/download`, token }));

      let filePath = null;
      if (material.fileUrl && material.fileUrl.includes('/api/files/')) {
        const idx = material.fileUrl.indexOf('/api/files/');
        filePath = material.fileUrl.slice(idx);
      }
      if (filePath) {
        checks.push(await callApi({ path: filePath, token }));
      }
    }

    dbUserId = (await prisma.user.findUnique({ where: { email }, select: { id: true } }))?.id || null;

    const failed = checks.filter((c) => !c.ok);

    console.log(JSON.stringify({
      startedAt,
      baseUrl,
      diagnosticsUser: email,
      context: {
        university,
        major,
        semester,
        subject,
        material: material ? { id: material.id, title: material.title, fileUrl: material.fileUrl } : null,
      },
      totalChecks: checks.length,
      failedCount: failed.length,
      failed,
      checks,
    }, null, 2));
  } catch (err) {
    console.error('DIAGNOSTIC_ERROR', err && err.message ? err.message : err);
    process.exitCode = 1;
  } finally {
    try {
      if (dbUserId) {
        await prisma.user.delete({ where: { id: dbUserId } });
      } else {
        const dbUser = await prisma.user.findUnique({ where: { email } });
        if (dbUser) await prisma.user.delete({ where: { id: dbUser.id } });
      }
    } catch {}

    try {
      if (createdUserId) {
        await supabaseAdmin.auth.admin.deleteUser(createdUserId);
      } else {
        const listed = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 });
        const found = listed.data?.users?.find((u) => u.email === email);
        if (found?.id) await supabaseAdmin.auth.admin.deleteUser(found.id);
      }
    } catch {}

    await prisma.$disconnect();
  }
})();
