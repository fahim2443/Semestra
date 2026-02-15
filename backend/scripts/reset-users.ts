/**
 * Script to delete old test users and create new ones with proper roles.
 * Run with: npx tsx scripts/reset-users.ts
 */

import { createClient } from '@supabase/supabase-js';
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
dotenv.config();

const prisma = new PrismaClient();
const supabaseAdmin = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const OLD_EMAILS = [
  'admin@du.ac.bd',
  'student@du.ac.bd',
  'karim@du.ac.bd',
  'fatima@du.ac.bd',
];

const NEW_USERS = [
  {
    email: 'admin@du.ac.bd',
    password: 'password123',
    displayName: 'Admin User',
    role: 'ADMIN' as const,
  },
  {
    email: 'classrep@du.ac.bd',
    password: 'password123',
    displayName: 'CR Rahim',
    role: 'CLASS_REP' as const,
  },
  {
    email: 'student@du.ac.bd',
    password: 'password123',
    displayName: 'Rahim Ahmed',
    role: 'STUDENT' as const,
  },
];

async function deleteOldUsers() {
  console.log('🗑️  Deleting old test users...\n');

  for (const email of OLD_EMAILS) {
    // 1. Delete from Prisma DB
    const dbUser = await prisma.user.findUnique({ where: { email } });
    if (dbUser) {
      await prisma.activityLog.deleteMany({ where: { userId: dbUser.id } });
      await prisma.download.deleteMany({ where: { userId: dbUser.id } });
      await prisma.upvote.deleteMany({ where: { userId: dbUser.id } });
      await prisma.materialVersion.deleteMany({ where: { uploadedById: dbUser.id } });
      const materials = await prisma.material.findMany({ where: { uploaderId: dbUser.id } });
      for (const mat of materials) {
        await prisma.materialTopic.deleteMany({ where: { materialId: mat.id } });
        await prisma.materialVersion.deleteMany({ where: { materialId: mat.id } });
        await prisma.upvote.deleteMany({ where: { materialId: mat.id } });
        await prisma.download.deleteMany({ where: { materialId: mat.id } });
        await prisma.activityLog.deleteMany({ where: { materialId: mat.id } });
      }
      await prisma.material.deleteMany({ where: { uploaderId: dbUser.id } });
      await prisma.universityDeleteVote.deleteMany({ where: { userId: dbUser.id } });
      await prisma.user.delete({ where: { id: dbUser.id } });
      console.log(`  ✅ DB: deleted ${email}`);
    } else {
      console.log(`  ⏭️  DB: ${email} not found`);
    }

    // 2. Delete from Supabase Auth (use service role API)
    if (dbUser?.supabaseId) {
      const { error } = await supabaseAdmin.auth.admin.deleteUser(dbUser.supabaseId);
      console.log(error ? `  ⚠️  Auth: ${error.message}` : `  ✅ Auth: deleted ${email}`);
    } else {
      console.log(`  ⏭️  Auth: no supabaseId for ${email}`);
    }
  }
}

async function createNewUsers() {
  console.log('\n👥 Creating new test users...\n');

  // Find DU university
  const du = await prisma.university.findUnique({ where: { slug: 'du' } });
  if (!du) {
    console.error('❌ University of Dhaka not found! Run seed first.');
    return;
  }

  for (const u of NEW_USERS) {
    // 1. Create in Supabase Auth (with email_confirm: true so they're pre-verified)
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: u.email,
      password: u.password,
      email_confirm: true,
      user_metadata: { full_name: u.displayName },
    });

    if (error) {
      console.log(`  ⚠️  Supabase Auth error for ${u.email}: ${error.message}`);
      continue;
    }

    const supabaseId = data.user.id;

    // 2. Create in Prisma DB
    const dbUser = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        supabaseId,
        role: u.role,
        displayName: u.displayName,
        isVerified: true,
        universityId: du.id,
      },
      create: {
        supabaseId,
        email: u.email,
        displayName: u.displayName,
        universityId: du.id,
        role: u.role,
        isVerified: true,
        isVerifiedUploader: u.role === 'ADMIN',
        contributionScore: 0,
      },
    });

    console.log(`  ✅ Created ${u.email} — role: ${u.role} (Supabase ID: ${supabaseId.slice(0, 8)}...)`);
  }
}

async function main() {
  try {
    await deleteOldUsers();
    await createNewUsers();

    console.log('\n🎉 Done! New test credentials:');
    console.log('─────────────────────────────────────');
    console.log('  Admin:     admin@du.ac.bd / password123');
    console.log('  Class Rep: classrep@du.ac.bd / password123');
    console.log('  Student:   student@du.ac.bd / password123');
    console.log('  Gmail:     (use your own Google account)');
    console.log('─────────────────────────────────────');
  } catch (err) {
    console.error('❌ Error:', err);
  } finally {
    await prisma.$disconnect();
  }
}

main();
