import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const SEED_USERS = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    email: 'jordan.lee@company.internal',
    name: 'Jordan Lee',
    department: 'Engineering',
    role: 'USER',
    isActive: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    email: 'alex.rivera@company.internal',
    name: 'Alex Rivera',
    department: 'Design',
    role: 'USER',
    isActive: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    email: 'samira.khan@company.internal',
    name: 'Samira Khan',
    department: 'Product',
    role: 'USER',
    isActive: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111104',
    email: 'taylor.brooks@company.internal',
    name: 'Taylor Brooks',
    department: 'Customer Support',
    role: 'USER',
    isActive: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111105',
    email: 'morgan.patel@company.internal',
    name: 'Morgan Patel',
    department: 'People Ops',
    role: 'ADMIN',
    isActive: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111106',
    email: 'casey.former@company.internal',
    name: 'Casey Former',
    department: 'Engineering',
    role: 'USER',
    isActive: false,
  },
] as const;

const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000);

const SEED_KUDOS = [
  {
    id: '22222222-2222-4222-8222-222222222201',
    senderId: SEED_USERS[0].id,
    recipientId: SEED_USERS[1].id,
    message: 'Huge thanks for turning around the updated dashboard wireframes so quickly!',
    createdAt: hoursAgo(1),
    isVisible: true,
    moderatedBy: null,
    moderatedAt: null,
    reasonForModeration: null,
  },
  {
    id: '22222222-2222-4222-8222-222222222202',
    senderId: SEED_USERS[2].id,
    recipientId: SEED_USERS[0].id,
    message: 'Appreciate you jumping on the production incident call and fixing the query bottleneck.',
    createdAt: hoursAgo(3),
    isVisible: true,
    moderatedBy: null,
    moderatedAt: null,
    reasonForModeration: null,
  },
  {
    id: '22222222-2222-4222-8222-222222222203',
    senderId: SEED_USERS[3].id,
    recipientId: SEED_USERS[2].id,
    message: 'Thank you for writing such clear release notes for the support team!',
    createdAt: hoursAgo(6),
    isVisible: true,
    moderatedBy: null,
    moderatedAt: null,
    reasonForModeration: null,
  },
  {
    id: '22222222-2222-4222-8222-222222222204',
    senderId: SEED_USERS[1].id,
    recipientId: SEED_USERS[3].id,
    message: 'Your customer feedback summary helped us catch two high-impact UX issues early.',
    createdAt: hoursAgo(12),
    isVisible: true,
    moderatedBy: null,
    moderatedAt: null,
    reasonForModeration: null,
  },
  {
    id: '22222222-2222-4222-8222-222222222205',
    senderId: SEED_USERS[4].id,
    recipientId: SEED_USERS[1].id,
    message: 'Loved the accessible color contrast audit across our internal tools.',
    createdAt: hoursAgo(24),
    isVisible: true,
    moderatedBy: null,
    moderatedAt: null,
    reasonForModeration: null,
  },
  {
    id: '22222222-2222-4222-8222-222222222206',
    senderId: SEED_USERS[0].id,
    recipientId: SEED_USERS[2].id,
    message: '[Sample moderated kudos] Unprofessional remark removed from public view.',
    createdAt: hoursAgo(26),
    isVisible: false,
    moderatedBy: SEED_USERS[4].id,
    moderatedAt: hoursAgo(25),
    reasonForModeration: 'Seeded example of hidden content violating tone guidelines.',
  },
] as const;

async function main() {
  for (const user of SEED_USERS) {
    await prisma.user.upsert({
      where: { id: user.id },
      update: {
        email: user.email,
        name: user.name,
        department: user.department,
        role: user.role,
        isActive: user.isActive,
      },
      create: { ...user },
    });
  }

  for (const kudos of SEED_KUDOS) {
    await prisma.kudos.upsert({
      where: { id: kudos.id },
      update: {},
      create: { ...kudos },
    });
  }

  const [userCount, visibleKudosCount, hiddenKudosCount] = await Promise.all([
    prisma.user.count(),
    prisma.kudos.count({ where: { isVisible: true } }),
    prisma.kudos.count({ where: { isVisible: false } }),
  ]);

  console.log(
    `Seed complete: ${userCount} users, ${visibleKudosCount} visible kudos, ${hiddenKudosCount} hidden kudos.`
  );
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
