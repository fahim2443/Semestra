"use strict";
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
    console.log('🌱 Seeding database...');
    // Create Universities
    const uni1 = await prisma.university.upsert({
        where: { slug: 'du' },
        update: {},
        create: {
            name: 'University of Dhaka',
            slug: 'du',
            emailDomain: 'du.ac.bd',
            viewAccess: 'UNIVERSITY_ONLY',
            logoUrl: null,
        },
    });
    const uni2 = await prisma.university.upsert({
        where: { slug: 'buet' },
        update: {},
        create: {
            name: 'Bangladesh University of Engineering and Technology',
            slug: 'buet',
            emailDomain: 'buet.ac.bd',
            viewAccess: 'PUBLIC',
            logoUrl: null,
        },
    });
    const uni3 = await prisma.university.upsert({
        where: { slug: 'nsu' },
        update: {},
        create: {
            name: 'North South University',
            slug: 'nsu',
            emailDomain: 'northsouth.edu',
            viewAccess: 'PUBLIC',
            logoUrl: null,
        },
    });
    console.log('✅ Universities created');
    // Create Majors for DU
    const cse = await prisma.major.upsert({
        where: { universityId_code: { universityId: uni1.id, code: 'CSE' } },
        update: {},
        create: {
            universityId: uni1.id,
            name: 'Computer Science & Engineering',
            code: 'CSE',
        },
    });
    const eee = await prisma.major.upsert({
        where: { universityId_code: { universityId: uni1.id, code: 'EEE' } },
        update: {},
        create: {
            universityId: uni1.id,
            name: 'Electrical & Electronic Engineering',
            code: 'EEE',
        },
    });
    const bba = await prisma.major.upsert({
        where: { universityId_code: { universityId: uni1.id, code: 'BBA' } },
        update: {},
        create: {
            universityId: uni1.id,
            name: 'Business Administration',
            code: 'BBA',
        },
    });
    console.log('✅ Majors created');
    // Create Semesters for CSE
    const semesters = [];
    for (let i = 1; i <= 8; i++) {
        const sem = await prisma.semester.upsert({
            where: { majorId_number: { majorId: cse.id, number: i } },
            update: {},
            create: {
                majorId: cse.id,
                number: i,
                name: `Semester ${i}`,
            },
        });
        semesters.push(sem);
    }
    console.log('✅ Semesters created');
    // Create Subjects for Semester 1
    const subjects = [
        { code: 'CSE101', name: 'Introduction to Computer Science' },
        { code: 'CSE102', name: 'Structured Programming' },
        { code: 'MAT101', name: 'Calculus I' },
        { code: 'PHY101', name: 'Physics I' },
        { code: 'ENG101', name: 'English Composition' },
    ];
    const createdSubjects = [];
    for (const subj of subjects) {
        const s = await prisma.subject.upsert({
            where: { semesterId_code: { semesterId: semesters[0].id, code: subj.code } },
            update: {},
            create: {
                semesterId: semesters[0].id,
                code: subj.code,
                name: subj.name,
            },
        });
        createdSubjects.push(s);
    }
    // Create Subjects for Semester 3
    const sem3Subjects = [
        { code: 'CSE201', name: 'Data Structures' },
        { code: 'CSE202', name: 'Object-Oriented Programming' },
        { code: 'CSE203', name: 'Discrete Mathematics' },
        { code: 'CSE204', name: 'Digital Logic Design' },
    ];
    for (const subj of sem3Subjects) {
        const s = await prisma.subject.upsert({
            where: { semesterId_code: { semesterId: semesters[2].id, code: subj.code } },
            update: {},
            create: {
                semesterId: semesters[2].id,
                code: subj.code,
                name: subj.name,
            },
        });
        createdSubjects.push(s);
    }
    console.log('✅ Subjects created');
    // Create Topics for CSE102 (Structured Programming)
    const cse102 = createdSubjects.find(s => s.code === 'CSE102');
    const topics = [
        'Variables & Data Types',
        'Control Flow',
        'Functions',
        'Arrays',
        'Pointers',
        'File I/O',
        'Structures',
    ];
    const createdTopics = [];
    for (const topicName of topics) {
        const t = await prisma.topic.upsert({
            where: { subjectId_name: { subjectId: cse102.id, name: topicName } },
            update: {},
            create: {
                subjectId: cse102.id,
                name: topicName,
            },
        });
        createdTopics.push(t);
    }
    console.log('✅ Topics created');
    // Create Demo Users (no passwordHash needed — auth handled by Supabase)
    const adminUser = await prisma.user.upsert({
        where: { email: 'admin@du.ac.bd' },
        update: {},
        create: {
            email: 'admin@du.ac.bd',
            displayName: 'Class Rep User',
            universityId: uni1.id,
            role: 'CLASS_REP',
            isVerified: true,
            contributionScore: 100,
        },
    });
    const studentUser = await prisma.user.upsert({
        where: { email: 'student@du.ac.bd' },
        update: {},
        create: {
            email: 'student@du.ac.bd',
            displayName: 'Rahim Ahmed',
            universityId: uni1.id,
            role: 'STUDENT',
            isVerified: true,
            contributionScore: 75,
        },
    });
    const student2 = await prisma.user.upsert({
        where: { email: 'karim@du.ac.bd' },
        update: {},
        create: {
            email: 'karim@du.ac.bd',
            displayName: 'Karim Hassan',
            universityId: uni1.id,
            role: 'STUDENT',
            isVerified: true,
            contributionScore: 35,
        },
    });
    const student3 = await prisma.user.upsert({
        where: { email: 'fatima@du.ac.bd' },
        update: {},
        create: {
            email: 'fatima@du.ac.bd',
            displayName: 'Fatima Khan',
            universityId: uni1.id,
            role: 'STUDENT',
            isVerified: true,
            contributionScore: 92,
        },
    });
    console.log('✅ Users created');
    // Create Sample Materials
    const material1 = await prisma.material.upsert({
        where: { id: '00000000-0000-0000-0000-000000000001' },
        update: {},
        create: {
            id: '00000000-0000-0000-0000-000000000001',
            subjectId: cse102.id,
            uploaderId: studentUser.id,
            title: 'Complete C Programming Notes',
            description: 'Comprehensive notes covering all topics of structured programming in C',
            materialType: 'LECTURE_NOTE',
            fileUrl: '/uploads/sample-notes.pdf',
            fileType: 'application/pdf',
            fileSize: 2500000,
            originalFileName: 'c-programming-notes.pdf',
            chapters: ['Variables', 'Control Flow', 'Functions', 'Arrays', 'Pointers'],
            difficultyLevel: 'MEDIUM',
            isImportant: true,
            upvoteCount: 45,
            downloadCount: 230,
            currentVersion: 2,
        },
    });
    const material2 = await prisma.material.upsert({
        where: { id: '00000000-0000-0000-0000-000000000002' },
        update: {},
        create: {
            id: '00000000-0000-0000-0000-000000000002',
            subjectId: cse102.id,
            uploaderId: student3.id,
            title: 'Mid-term Exam 2024',
            description: 'Mid-term question paper with solutions',
            materialType: 'QUESTION_PAPER',
            examType: 'MIDTERM',
            examYear: 2024,
            fileUrl: '/uploads/sample-midterm.pdf',
            fileType: 'application/pdf',
            fileSize: 850000,
            originalFileName: 'midterm-2024.pdf',
            chapters: ['Variables', 'Control Flow', 'Functions'],
            difficultyLevel: 'MEDIUM',
            isImportant: true,
            upvoteCount: 78,
            downloadCount: 512,
            currentVersion: 1,
        },
    });
    const material3 = await prisma.material.upsert({
        where: { id: '00000000-0000-0000-0000-000000000003' },
        update: {},
        create: {
            id: '00000000-0000-0000-0000-000000000003',
            subjectId: cse102.id,
            uploaderId: student2.id,
            title: 'Final Exam 2023',
            description: 'Final examination question paper',
            materialType: 'QUESTION_PAPER',
            examType: 'FINAL',
            examYear: 2023,
            fileUrl: '/uploads/sample-final.pdf',
            fileType: 'application/pdf',
            fileSize: 920000,
            originalFileName: 'final-2023.pdf',
            chapters: ['Arrays', 'Pointers', 'Structures', 'File I/O'],
            difficultyLevel: 'HARD',
            isImportant: true,
            upvoteCount: 92,
            downloadCount: 687,
            currentVersion: 1,
        },
    });
    const material4 = await prisma.material.upsert({
        where: { id: '00000000-0000-0000-0000-000000000004' },
        update: {},
        create: {
            id: '00000000-0000-0000-0000-000000000004',
            subjectId: cse102.id,
            uploaderId: adminUser.id,
            title: 'Lecture Slides - Week 1 to 5',
            description: 'Official lecture slides from the course instructor',
            materialType: 'SLIDE',
            fileUrl: '/uploads/sample-slides.pptx',
            fileType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            fileSize: 4500000,
            originalFileName: 'cse102-slides-w1-5.pptx',
            chapters: ['Variables', 'Control Flow', 'Functions'],
            difficultyLevel: 'EASY',
            isImportant: false,
            upvoteCount: 34,
            downloadCount: 189,
            currentVersion: 1,
        },
    });
    const material5 = await prisma.material.upsert({
        where: { id: '00000000-0000-0000-0000-000000000005' },
        update: {},
        create: {
            id: '00000000-0000-0000-0000-000000000005',
            subjectId: cse102.id,
            uploaderId: student3.id,
            title: 'Final Exam 2022',
            description: 'Previous year final exam paper',
            materialType: 'QUESTION_PAPER',
            examType: 'FINAL',
            examYear: 2022,
            fileUrl: '/uploads/final-2022.pdf',
            fileType: 'application/pdf',
            fileSize: 780000,
            originalFileName: 'final-2022.pdf',
            chapters: ['All Topics'],
            difficultyLevel: 'HARD',
            isImportant: true,
            upvoteCount: 65,
            downloadCount: 423,
            currentVersion: 1,
        },
    });
    console.log('✅ Materials created');
    // Create Material Versions
    await prisma.materialVersion.upsert({
        where: { materialId_versionNumber: { materialId: material1.id, versionNumber: 1 } },
        update: {},
        create: {
            materialId: material1.id,
            versionNumber: 1,
            fileUrl: '/uploads/sample-notes-v1.pdf',
            fileSize: 2200000,
            fileType: 'application/pdf',
            originalFileName: 'c-programming-notes-v1.pdf',
            uploadedById: studentUser.id,
            changeNote: 'Initial upload',
        },
    });
    await prisma.materialVersion.upsert({
        where: { materialId_versionNumber: { materialId: material1.id, versionNumber: 2 } },
        update: {},
        create: {
            materialId: material1.id,
            versionNumber: 2,
            fileUrl: '/uploads/sample-notes.pdf',
            fileSize: 2500000,
            fileType: 'application/pdf',
            originalFileName: 'c-programming-notes.pdf',
            uploadedById: studentUser.id,
            changeNote: 'Added pointers and file I/O chapters',
        },
    });
    console.log('✅ Material versions created');
    // Create Topic associations
    await prisma.materialTopic.upsert({
        where: { materialId_topicId: { materialId: material1.id, topicId: createdTopics[0].id } },
        update: {},
        create: { materialId: material1.id, topicId: createdTopics[0].id },
    });
    await prisma.materialTopic.upsert({
        where: { materialId_topicId: { materialId: material1.id, topicId: createdTopics[1].id } },
        update: {},
        create: { materialId: material1.id, topicId: createdTopics[1].id },
    });
    await prisma.materialTopic.upsert({
        where: { materialId_topicId: { materialId: material1.id, topicId: createdTopics[2].id } },
        update: {},
        create: { materialId: material1.id, topicId: createdTopics[2].id },
    });
    console.log('✅ Topic associations created');
    // Create some upvotes (batched)
    const users = [adminUser, studentUser, student2, student3];
    const materials = [material1, material2, material3, material4, material5];
    const upvoteData = [];
    for (const mat of materials) {
        for (const u of users.slice(0, 2)) {
            upvoteData.push({ userId: u.id, materialId: mat.id });
        }
    }
    await prisma.upvote.createMany({ data: upvoteData, skipDuplicates: true });
    console.log('✅ Upvotes created');
    // Create download records (batched)
    const downloadData = [];
    for (const mat of materials) {
        for (let i = 0; i < 3; i++) {
            downloadData.push({ userId: users[i % users.length].id, materialId: mat.id });
        }
    }
    await prisma.download.createMany({ data: downloadData });
    console.log('✅ Downloads created');
    // Create activity logs (batched)
    const logData = materials.map((mat) => ({
        userId: mat.uploaderId,
        materialId: mat.id,
        universityId: uni1.id,
        action: 'UPLOAD',
        metadata: { title: mat.title },
    }));
    await prisma.activityLog.createMany({ data: logData });
    console.log('✅ Activity logs created');
    console.log('\n🎉 Database seeded successfully!');
    console.log('\n📝 Demo Credentials:');
    console.log('   Admin: admin@du.ac.bd / password123');
    console.log('   Student: student@du.ac.bd / password123');
    console.log('   Student 2: karim@du.ac.bd / password123');
    console.log('   Student 3: fatima@du.ac.bd / password123');
}
main()
    .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=seed.js.map