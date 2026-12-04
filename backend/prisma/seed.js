require("dotenv").config();
const bcrypt = require("bcrypt");
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const TYPES = ["Retail", "Manufacturing", "IT Services", "Wholesale", "Food & drink", "Other"];

async function main() {
  for (const name of TYPES) {
    const type = await prisma.businessType.upsert({ where: { name }, update: {}, create: { name } });
    await prisma.chatRoom.upsert({ where: { businessTypeId: type.id }, update: {}, create: { businessTypeId: type.id } });
  }
  const email = process.env.ADMIN_EMAIL || "admin@bizlink.local";
  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD || "Admin@12345", 12);
  await prisma.user.upsert({
    where: { email },
    update: {},
    create: { name: "BizLink Admin", email, phone: "0000000000", passwordHash, role: "ADMIN", status: "ACTIVE" },
  });
  console.log("Seeded business types, chatrooms and admin:", email);
}
main().finally(() => prisma.$disconnect());
