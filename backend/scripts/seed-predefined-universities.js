const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({
  datasources: {
    db: { url: process.env.DIRECT_URL || process.env.DATABASE_URL },
  },
});

const universities = [
  { name: 'University of Dhaka', emailDomain: 'du.ac.bd' },
  { name: 'Bangladesh University of Engineering and Technology', emailDomain: 'buet.ac.bd' },
  { name: 'North South University', emailDomain: 'northsouth.edu' },
  { name: 'BRAC University', emailDomain: 'bracu.ac.bd' },
  { name: 'Independent University Bangladesh', emailDomain: 'iub.edu.bd' },
  { name: 'Jahangirnagar University', emailDomain: 'juniv.edu' },
  { name: 'Chittagong University of Engineering and Technology', emailDomain: 'cuet.ac.bd' },
  { name: 'Rajshahi University', emailDomain: 'ru.ac.bd' },
  { name: 'Khulna University of Engineering and Technology', emailDomain: 'kuet.ac.bd' },
  { name: 'Shahjalal University of Science and Technology', emailDomain: 'sust.edu' },
  { name: 'East West University', emailDomain: 'ewubd.edu' },
  { name: 'American International University Bangladesh', emailDomain: 'aiub.edu' },
  { name: 'Ahsanullah University of Science and Technology', emailDomain: 'aust.edu' },
  { name: 'United International University', emailDomain: 'uiu.ac.bd' },
  { name: 'Daffodil International University', emailDomain: 'diu.edu.bd' },
  { name: 'University of Liberal Arts Bangladesh', emailDomain: 'ulab.edu.bd' },
  { name: 'Military Institute of Science and Technology', emailDomain: 'mist.ac.bd' },
  { name: 'Islamic University of Technology', emailDomain: 'iut-dhaka.edu' },
  { name: 'University of Asia Pacific', emailDomain: 'uap-bd.edu' },
  { name: 'Stamford University Bangladesh', emailDomain: 'stamforduniversity.edu.bd' },
  { name: 'Bangladesh University of Professionals', emailDomain: 'bup.edu.bd' },
  { name: 'Bangabandhu Sheikh Mujibur Rahman Science and Technology University', emailDomain: 'bsmrstu.edu.bd' },
  { name: 'Comilla University', emailDomain: 'cou.ac.bd' },
  { name: 'Pabna University of Science and Technology', emailDomain: 'pust.ac.bd' },
  { name: 'Jessore University of Science and Technology', emailDomain: 'just.edu.bd' },
  { name: 'Noakhali Science and Technology University', emailDomain: 'nstu.edu.bd' },
  { name: 'Rajshahi University of Engineering and Technology', emailDomain: 'ruet.ac.bd' },
  { name: 'Dhaka University of Engineering and Technology', emailDomain: 'duet.ac.bd' },
  { name: 'Hajee Mohammad Danesh Science and Technology University', emailDomain: 'hstu.ac.bd' },
  { name: 'Mawlana Bhashani Science and Technology University', emailDomain: 'mbstu.ac.bd' },
  { name: 'Bangabandhu Sheikh Mujibur Rahman Digital University', emailDomain: 'bdu.ac.bd' },
  { name: 'Canadian University of Bangladesh', emailDomain: 'cub.edu.bd' },
  { name: 'Primeasia University', emailDomain: 'primeasia.edu.bd' },
  { name: 'Bangladesh Army University of Engineering and Technology', emailDomain: 'bauet.ac.bd' },
  { name: 'Sylhet International University', emailDomain: 'siu.edu.bd' },
  { name: 'Leading University', emailDomain: 'lus.ac.bd' },
  { name: 'Green University of Bangladesh', emailDomain: 'green.edu.bd' },
  { name: 'City University', emailDomain: 'cityuniversity.edu.bd' },
  { name: 'Bangladesh University of Business and Technology', emailDomain: 'bubt.edu.bd' },
  { name: 'Premier University Chittagong', emailDomain: 'puc.ac.bd' },
];

async function seed() {
  for (const uni of universities) {
    await prisma.predefinedUniversity.upsert({
      where: { emailDomain: uni.emailDomain },
      update: { name: uni.name },
      create: uni,
    });
  }
  console.log('Seeded ' + universities.length + ' predefined universities');
  await prisma.$disconnect();
}

seed().catch(e => { console.error(e); process.exit(1); });
