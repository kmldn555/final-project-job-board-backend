// [BE] prisma/seed.data.ts
import { Gender, ApplicationStatus } from "../src/generated/prisma/client.js";

const CITIES = ["Jakarta", "Bandung", "Surabaya", "Yogyakarta", "Medan"];
const EDUCATIONS = ["SMA/SMK", "D3", "S1", "S2", "S3"];
const STATUSES: ApplicationStatus[] = ["PENDING", "PROCESSED", "INTERVIEW", "ACCEPTED", "REJECTED"];

export const getAdminSeedData = () => ({
  fullName: "Budi Santoso",
  email: "budi@techcorp.id",
  password: "hashed_password_123",
  phone: "081122334455",
  role: "ADMIN" as const,
  isEmailVerified: true,
});

export const getCompanySeedData = (adminId: bigint) => ({
  adminId,
  name: "PT TechCorp Nusantara",
  slug: "pt-techcorp-nusantara",
  phone: "0215550199",
  email: "hr@techcorp.id",
  logo: "https://placehold.co/200x200/0b1f3a/f5b301?text=TC",
  description: "Perusahaan solusi perangkat lunak enterprise dan kecerdasan buatan di Indonesia.",
  industry: "Teknologi Informasi",
  city: "Jakarta",
  website: "https://techcorp.id",
});

export const buildApplicantSeedItem = (i: number) => ({
  fullName: `Kandidat Pelamar ${i + 1}`,
  email: `pelamar${i + 1}@mail.com`,
  password: "hashed_user_pass",
  phone: `0812000000${i + 10}`,
  role: "USER" as const,
  isEmailVerified: true,
  profilePic: `https://api.dicebear.com/7.x/avataaars/svg?seed=pelamar${i + 1}`,
  userProfile: {
    create: {
      birthPlace: CITIES[i % CITIES.length],
      birthDate: new Date(1990 + (i % 14), i % 12, (i % 28) + 1),
      gender: (i % 2 === 0 ? "MALE" : "FEMALE") as Gender,
      educationLevel: EDUCATIONS[i % EDUCATIONS.length],
      city: CITIES[i % CITIES.length],
    },
  },
});

export const getApplicantsSeedData = () =>
  Array.from({ length: 15 }, (_, idx) => buildApplicantSeedItem(idx));

export const getJobsSeedData = (companyId: bigint) => [
  { companyId, jobTitle: "Senior Frontend React Engineer", description: "Membangun antarmuka dashboard modern dengan React, TypeScript, dan Tailwind CSS.", category: "Teknologi Informasi", city: "Jakarta", province: "DKI Jakarta", salaryMin: 15000000, salaryMax: 24000000, tags: ["React", "TypeScript", "Tailwind"], deadline: new Date("2027-03-31"), isPublished: true, hasPreSelectionTest: true },
  { companyId, jobTitle: "Backend Node.js Developer", description: "Merancang REST API fungsional berkinerja tinggi menggunakan Express v5 dan Prisma ORM.", category: "Teknologi Informasi", city: "Bandung", province: "Jawa Barat", salaryMin: 13000000, salaryMax: 21000000, tags: ["Node.js", "PostgreSQL", "Prisma"], deadline: new Date("2027-03-25"), isPublished: true, hasPreSelectionTest: true },
  { companyId, jobTitle: "UI/UX Product Designer", description: "Merancang sistem desain dan alur pengguna aplikasi web maupun mobile.", category: "Desain & Kreatif", city: "Yogyakarta", province: "DI Yogyakarta", salaryMin: 9000000, salaryMax: 15000000, tags: ["Figma", "Design System"], deadline: new Date("2027-03-20"), isPublished: true, hasPreSelectionTest: false },
  { companyId, jobTitle: "Digital Growth Specialist", description: "Mengelola kampanye akuisisi berbayar, SEO, dan analitik konversi.", category: "Pemasaran", city: "Surabaya", province: "Jawa Timur", salaryMin: 8000000, salaryMax: 13000000, tags: ["SEO", "SEM", "Analytics"], deadline: new Date("2027-03-15"), isPublished: true, hasPreSelectionTest: false },
  { companyId, jobTitle: "Data Analyst (Draft)", description: "Menyusun dashboard BI eksekutif dan pemodelan query SQL.", category: "Data & Analitik", city: "Jakarta", province: "DKI Jakarta", salaryMin: 11000000, salaryMax: 17000000, tags: ["SQL", "Python", "BI"], deadline: new Date("2027-03-30"), isPublished: false, hasPreSelectionTest: false },
];

export const get25QuestionsWithOptions = () =>
  Array.from({ length: 25 }, (_, i) => {
    const correctIdx = i % 4;
    const choices = [
      "Fungsi murni deterministik tanpa efek samping",
      "Mengubah state global langsung di dalam method class",
      "Melewati validasi input Zod di sisi server",
      "Memfilter seluruh baris database di sisi client",
    ];
    return {
      questionText: `Soal #${i + 1}: Manakah praktik terbaik dalam pemrograman fungsional TypeScript?`,
      options: {
        create: choices.map((option, optIdx) => ({
          option,
          isCorrect: optIdx === correctIdx,
        })),
      },
    };
  });

export const buildApplicationSeedItem = (userId: bigint, jobPostingId: bigint, i: number) => ({
  userId,
  jobPostingId,
  cvUrl: `https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf?kandidat=${i + 1}`,
  expectedSalary: 8500000 + (i % 7) * 1500000,
  status: STATUSES[i % STATUSES.length],
  rejectionReason: STATUSES[i % STATUSES.length] === "REJECTED" ? "Pengalaman teknis belum sesuai kebutuhan posisi saat ini." : null,
  testScore: 60 + ((i * 7) % 40),
  isPriority: i % 3 === 0,
});