const { PrismaClient } = require("../src/generated/prisma");
const p = new PrismaClient();
console.log("promoCampaign", typeof p.promoCampaign);
console.log("promoClaim", typeof p.promoClaim);
p.$disconnect();
