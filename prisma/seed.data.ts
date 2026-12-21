// [BE] prisma/seed.data.ts
import type { ApplicationStatus, Gender } from "../src/generated/prisma/client.js";

const CITIES = ["Jakarta", "Bandung", "Surabaya", "Yogyakarta", "Medan"];
const EDUCATIONS = ["High School", "Diploma (D3)", "Bachelor (S1)", "Master (S2)", "Doctorate (S3)"];
const STATUSES: ApplicationStatus[] = ["PENDING", "PROCESSED", "INTERVIEW", "ACCEPTED", "REJECTED"];

export const getAdminSeedData = (hashedPassword: string) => ({
  fullName: "Budi Santoso",
  email: "admin@techcorp.id",
  password: hashedPassword,
  phone: "081122334455",
  role: "ADMIN" as const,
  isEmailVerified: true,
});

export const getCompanySeedData = (adminId: bigint) => ({
  adminId,
  name: "PT TechCorp Nusantara",
  slug: "pt-techcorp-nusantara",
  email: "hr@techcorp.id",
  phone: "0215550199",
  logo: "https://placehold.co/200x200/png",
  description: "Leading enterprise software and AI company in Indonesia.",
  industry: "Information Technology",
  city: "Jakarta",
  website: "https://techcorp.id",
});

export const getApplicantsSeedData = (hashedPassword: string) =>
  Array.from({ length: 15 }, (_, i) => ({
    user: {
      fullName: `Candidate ${i + 1}`,
      email: `applicant${i + 1}@mail.com`,
      password: hashedPassword,
      phone: `0812000000${i + 10}`,
      role: "USER" as const,
      isEmailVerified: true,
      profilePic: `https://api.dicebear.com/7.x/avataaars/svg?seed=candidate${i + 1}`,
    },
    profile: {
      birthDate: new Date(1989 + (i % 15), i % 12, (i % 28) + 1),
      gender: (i % 2 === 0 ? "MALE" : "FEMALE") as Gender,
      educationLevel: EDUCATIONS[i % EDUCATIONS.length],
      city: CITIES[i % CITIES.length],
      address: `Jl. Merdeka No. ${i + 10}, ${CITIES[i % CITIES.length]}`,
    },
    isPriority: i % 3 === 0,
  }));

export const getJobsSeedData = (companyId: bigint) => [
  {
    companyId,
    jobTitle: "Senior Frontend React Engineer",
    description: "Build modular React + TypeScript dashboards with Tailwind CSS v4.",
    category: "Engineering",
    province: "DKI Jakarta",
    city: "Jakarta",
    latitude: -6.2088,
    longitude: 106.8456,
    salaryMin: 15000000,
    salaryMax: 24000000,
    tags: ["React", "TypeScript", "Tailwind"],
    deadline: new Date("2027-06-30"),
    isPublished: true,
    hasPreSelectionTest: true,
  },
  {
    companyId,
    jobTitle: "Backend Node.js Developer",
    description: "Architect functional Express v5 & Prisma PostgreSQL APIs.",
    category: "Engineering",
    province: "Jawa Barat",
    city: "Bandung",
    latitude: -6.9175,
    longitude: 107.6191,
    salaryMin: 13000000,
    salaryMax: 21000000,
    tags: ["Node.js", "PostgreSQL", "Prisma"],
    deadline: new Date("2027-06-25"),
    isPublished: true,
    hasPreSelectionTest: true,
  },
  {
    companyId,
    jobTitle: "UI/UX Product Designer",
    description: "Design intuitive mobile and desktop recruitment workflows.",
    category: "Design",
    province: "DI Yogyakarta",
    city: "Yogyakarta",
    latitude: -7.7956,
    longitude: 110.3695,
    salaryMin: 9000000,
    salaryMax: 15000000,
    tags: ["Figma", "Design System"],
    deadline: new Date("2027-06-20"),
    isPublished: true,
    hasPreSelectionTest: false,
  },
  {
    companyId,
    jobTitle: "Digital Growth Specialist",
    description: "Scale paid acquisition, SEO, and conversion funnels.",
    category: "Marketing",
    province: "Jawa Timur",
    city: "Surabaya",
    latitude: -7.2575,
    longitude: 112.7521,
    salaryMin: 8000000,
    salaryMax: 13000000,
    tags: ["SEO", "SEM", "Analytics"],
    deadline: new Date("2027-06-15"),
    isPublished: true,
    hasPreSelectionTest: false,
  },
  {
    companyId,
    jobTitle: "Data Analyst (Draft)",
    description: "Build executive BI dashboards and SQL reporting models.",
    category: "Data",
    province: "DKI Jakarta",
    city: "Jakarta",
    latitude: -6.2088,
    longitude: 106.8456,
    salaryMin: 11000000,
    salaryMax: 17000000,
    tags: ["SQL", "Python", "BI"],
    deadline: new Date("2027-06-30"),
    isPublished: false,
    hasPreSelectionTest: false,
  },
];

export const get25QuestionsSeedData = () =>
  Array.from({ length: 25 }, (_, i) => ({
    questionText: `Question #${i + 1}: Which practice best supports clean functional TypeScript code?`,
    options: [
      { option: "Writing small, pure functions with clear inputs and outputs", isCorrect: i % 4 === 0 },
      { option: "Mutating shared global state across unrelated modules", isCorrect: i % 4 === 1 },
      { option: "Skipping server-side Zod validation on API endpoints", isCorrect: i % 4 === 2 },
      { option: "Loading entire database tables into the browser for filtering", isCorrect: i % 4 === 3 },
    ],
  }));

export const buildApplicationSeedData = (
  userId: bigint,
  jobPostingId: bigint,
  isPriority: boolean,
  i: number
) => ({
  userId,
  jobPostingId,
  cvUrl: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
  expectedSalary: 8500000 + (i % 7) * 1500000,
  status: STATUSES[i % STATUSES.length],
  rejectionReason:
    STATUSES[i % STATUSES.length] === "REJECTED"
      ? "Current experience does not yet match the role requirements."
      : null,
  testScore: 60 + ((i * 7) % 40),
  isPriority,
});