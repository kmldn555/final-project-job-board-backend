// [BE] prisma/seed.data.ts
import { Gender, ApplicationStatus } from "../src/generated/prisma/client.js";

const CITIES = ["Jakarta", "Bandung", "Surabaya", "Yogyakarta", "Medan"];
const EDUCATIONS = ["SMA/SMK", "D3", "S1", "S2", "S3"];
const STATUSES: ApplicationStatus[] = [
  "PENDING",
  "PROCESSED",
  "INTERVIEW",
  "ACCEPTED",
  "REJECTED",
];

export type EmployerJobSeed = {
  jobTitle: string;
  description: string;
  category: string;
  city: string;
  province: string;
  latitude: number;
  longitude: number;
  salaryMin: number;
  salaryMax: number;
  tags: string[];
  deadline: Date;
  isPublished: boolean;
  hasPreSelectionTest: boolean;
  employmentType: string;
  workMode: string;
  isFeatured?: boolean;
};

export type EmployerSeed = {
  admin: {
    fullName: string;
    email: string;
    password: string;
    phone: string;
  };
  company: {
    name: string;
    slug: string;
    phone: string;
    email: string;
    logo: string;
    description: string;
    industry: string;
    city: string;
    latitude: number;
    longitude: number;
    website: string;
  };
  jobs: EmployerJobSeed[];
};

const LOGO = (label: string, color: string) =>
  `https://placehold.co/200x200/${color}/f5b301?text=${label}`;

export const getEmployersSeedData = (): EmployerSeed[] => [
  {
    admin: {
      fullName: "Budi Santoso",
      email: "budi@techcorp.id",
      password: "Admin123!",
      phone: "081122334455",
    },
    company: {
      name: "PT TechCorp Nusantara",
      slug: "pt-techcorp-nusantara",
      phone: "0215550199",
      email: "hr@techcorp.id",
      logo: LOGO("TC", "0b1f3a"),
      description:
        "Perusahaan solusi perangkat lunak enterprise dan kecerdasan buatan di Indonesia. Tim produk kami tersebar di Jakarta dan Bandung.",
      industry: "Technology",
      city: "Kota Jakarta Selatan",
      latitude: -6.2615,
      longitude: 106.8106,
      website: "https://techcorp.id",
    },
    jobs: [
      {
        jobTitle: "Senior Frontend React Engineer",
        description:
          "<p>Membangun antarmuka dashboard modern dengan React, TypeScript, dan Tailwind CSS.</p><p>Berkolaborasi dengan tim desain untuk menjaga konsistensi design system.</p>",
        category: "technology",
        city: "Kota Jakarta Selatan",
        province: "DKI Jakarta",
        latitude: -6.2615,
        longitude: 106.8106,
        salaryMin: 15000000,
        salaryMax: 24000000,
        tags: ["React", "TypeScript", "Tailwind"],
        deadline: new Date("2027-03-31"),
        isPublished: true,
        hasPreSelectionTest: true,
        employmentType: "Full-time",
        workMode: "Remote",
        isFeatured: true,
      },
      {
        jobTitle: "Backend Node.js Developer",
        description:
          "<p>Merancang REST API berkinerja tinggi menggunakan Express dan Prisma ORM.</p><p>Menjaga kualitas query dan performa database PostgreSQL.</p>",
        category: "technology",
        city: "Kota Bandung",
        province: "Jawa Barat",
        latitude: -6.9175,
        longitude: 107.6191,
        salaryMin: 13000000,
        salaryMax: 21000000,
        tags: ["Node.js", "PostgreSQL", "Prisma"],
        deadline: new Date("2027-03-25"),
        isPublished: true,
        hasPreSelectionTest: true,
        employmentType: "Full-time",
        workMode: "Hybrid",
      },
      {
        jobTitle: "QA Automation Engineer",
        description:
          "<p>Menulis dan merawat test otomatis end-to-end untuk aplikasi web internal.</p>",
        category: "technology",
        city: "Kota Jakarta Selatan",
        province: "DKI Jakarta",
        latitude: -6.2615,
        longitude: 106.8106,
        salaryMin: 9000000,
        salaryMax: 14000000,
        tags: ["Playwright", "Cypress", "CI/CD"],
        deadline: new Date("2027-02-28"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Contract",
        workMode: "On-site",
      },
      {
        jobTitle: "Data Analyst (Draft)",
        description:
          "<p>Menyusun dashboard BI eksekutif dan pemodelan query SQL.</p>",
        category: "technology",
        city: "Kota Jakarta Selatan",
        province: "DKI Jakarta",
        latitude: -6.2615,
        longitude: 106.8106,
        salaryMin: 11000000,
        salaryMax: 17000000,
        tags: ["SQL", "Python", "BI"],
        deadline: new Date("2027-03-30"),
        isPublished: false,
        hasPreSelectionTest: false,
        employmentType: "Full-time",
        workMode: "Hybrid",
      },
    ],
  },
  {
    admin: {
      fullName: "Sari Wulandari",
      email: "sari@kreativa.id",
      password: "Admin123!",
      phone: "082233445566",
    },
    company: {
      name: "CV Kreativa Studio",
      slug: "cv-kreativa-studio",
      phone: "0225550177",
      email: "hello@kreativa.id",
      logo: LOGO("KS", "7c3aed"),
      description:
        "Studio desain produk digital yang mengerjakan aplikasi mobile dan web untuk klien di seluruh Indonesia.",
      industry: "Design",
      city: "Kota Bandung",
      latitude: -6.9175,
      longitude: 107.6191,
      website: "https://kreativa.id",
    },
    jobs: [
      {
        jobTitle: "UI/UX Product Designer",
        description:
          "<p>Merancang sistem desain dan alur pengguna aplikasi web maupun mobile.</p><p>Melakukan riset pengguna singkat sebelum masuk tahap desain.</p>",
        category: "design",
        city: "Kota Bandung",
        province: "Jawa Barat",
        latitude: -6.9175,
        longitude: 107.6191,
        salaryMin: 9000000,
        salaryMax: 15000000,
        tags: ["Figma", "Design System", "User Research"],
        deadline: new Date("2027-03-20"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Full-time",
        workMode: "On-site",
        isFeatured: true,
      },
      {
        jobTitle: "Motion Designer",
        description:
          "<p>Membuat animasi produk untuk kebutuhan kampanye dan onboarding aplikasi.</p>",
        category: "design",
        city: "Kota Bandung",
        province: "Jawa Barat",
        latitude: -6.9175,
        longitude: 107.6191,
        salaryMin: 7000000,
        salaryMax: 12000000,
        tags: ["After Effects", "Lottie", "Motion"],
        deadline: new Date("2027-03-10"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Contract",
        workMode: "Remote",
      },
      {
        jobTitle: "Brand Designer",
        description:
          "<p>Mengembangkan identitas visual dan panduan brand untuk klien baru.</p>",
        category: "design",
        city: "Kota Bandung",
        province: "Jawa Barat",
        latitude: -6.9175,
        longitude: 107.6191,
        salaryMin: 5000000,
        salaryMax: 9000000,
        tags: ["Branding", "Illustrator", "Typography"],
        deadline: new Date("2027-04-05"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Part-time",
        workMode: "Hybrid",
      },
    ],
  },
  {
    admin: {
      fullName: "Dimas Prakoso",
      email: "dimas@pemasaran.id",
      password: "Admin123!",
      phone: "083344556677",
    },
    company: {
      name: "PT Pemasaran Cerdas",
      slug: "pt-pemasaran-cerdas",
      phone: "0315550188",
      email: "career@pemasaran.id",
      logo: LOGO("PC", "059669"),
      description:
        "Agensi performance marketing yang membantu brand e-commerce tumbuh lewat data dan konten.",
      industry: "Marketing",
      city: "Kota Surabaya",
      latitude: -7.2575,
      longitude: 112.7521,
      website: "https://pemasaran.id",
    },
    jobs: [
      {
        jobTitle: "Digital Growth Specialist",
        description:
          "<p>Mengelola kampanye akuisisi berbayar, SEO, dan analitik konversi.</p>",
        category: "marketing",
        city: "Kota Surabaya",
        province: "Jawa Timur",
        latitude: -7.2575,
        longitude: 112.7521,
        salaryMin: 8000000,
        salaryMax: 13000000,
        tags: ["SEO", "SEM", "Analytics"],
        deadline: new Date("2027-03-15"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Full-time",
        workMode: "Hybrid",
      },
      {
        jobTitle: "Content Marketing Lead",
        description:
          "<p>Memimpin tim konten untuk kanal blog, newsletter, dan media sosial.</p>",
        category: "marketing",
        city: "Kota Surabaya",
        province: "Jawa Timur",
        latitude: -7.2575,
        longitude: 112.7521,
        salaryMin: 10000000,
        salaryMax: 16000000,
        tags: ["Content Strategy", "Copywriting", "SEO"],
        deadline: new Date("2027-03-22"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Full-time",
        workMode: "Remote",
      },
      {
        jobTitle: "Social Media Officer",
        description:
          "<p>Menjalankan kalender konten harian dan berinteraksi dengan komunitas.</p>",
        category: "marketing",
        city: "Kota Surabaya",
        province: "Jawa Timur",
        latitude: -7.2575,
        longitude: 112.7521,
        salaryMin: 3000000,
        salaryMax: 5000000,
        tags: ["Social Media", "Content", "Community"],
        deadline: new Date("2027-02-20"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Internship",
        workMode: "On-site",
      },
      {
        jobTitle: "Account Executive",
        description:
          "<p>Menjaga hubungan dengan klien agensi dan membuka peluang proyek baru.</p>",
        category: "sales",
        city: "Kota Surabaya",
        province: "Jawa Timur",
        latitude: -7.2575,
        longitude: 112.7521,
        salaryMin: 7000000,
        salaryMax: 12000000,
        tags: ["B2B Sales", "Negotiation", "CRM"],
        deadline: new Date("2027-03-28"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Full-time",
        workMode: "Hybrid",
      },
    ],
  },
  {
    admin: {
      fullName: "Ratna Kusuma",
      email: "ratna@sehathub.id",
      password: "Admin123!",
      phone: "084455667788",
    },
    company: {
      name: "PT Sehat Sentosa",
      slug: "pt-sehat-sentosa",
      phone: "0274555611",
      email: "hr@sehathub.id",
      logo: LOGO("SS", "dc2626"),
      description:
        "Jaringan klinik dan layanan telemedicine yang melayani pasien di Jawa dan Sumatera.",
      industry: "Healthcare",
      city: "Kota Yogyakarta",
      latitude: -7.7956,
      longitude: 110.3695,
      website: "https://sehathub.id",
    },
    jobs: [
      {
        jobTitle: "Product Marketing Manager",
        description:
          "<p>Menyusun strategi peluncuran layanan kesehatan digital baru.</p>",
        category: "marketing",
        city: "Kota Yogyakarta",
        province: "DI Yogyakarta",
        latitude: -7.7956,
        longitude: 110.3695,
        salaryMin: 12000000,
        salaryMax: 18000000,
        tags: ["Product Marketing", "Healthcare", "Research"],
        deadline: new Date("2027-03-18"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Full-time",
        workMode: "On-site",
      },
      {
        jobTitle: "Clinical Data Coordinator",
        description:
          "<p>Mengelola rekam medis elektronik dan memastikan kualitas data klinik.</p>",
        category: "healthcare",
        city: "Kota Yogyakarta",
        province: "DI Yogyakarta",
        latitude: -7.7956,
        longitude: 110.3695,
        salaryMin: 7000000,
        salaryMax: 11000000,
        tags: ["EMR", "Data Entry", "Compliance"],
        deadline: new Date("2027-03-12"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Full-time",
        workMode: "On-site",
      },
      {
        jobTitle: "Telemedicine Nurse",
        description:
          "<p>Melayani konsultasi pasien jarak jauh dan melakukan triase awal.</p>",
        category: "healthcare",
        city: "Kota Yogyakarta",
        province: "DI Yogyakarta",
        latitude: -7.7956,
        longitude: 110.3695,
        salaryMin: 5000000,
        salaryMax: 8000000,
        tags: ["Nursing", "Telehealth", "Patient Care"],
        deadline: new Date("2027-04-01"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Part-time",
        workMode: "Remote",
      },
    ],
  },
  {
    admin: {
      fullName: "Ahmad Fauzi",
      email: "ahmad@edukasibangsa.id",
      password: "Admin123!",
      phone: "085566778899",
    },
    company: {
      name: "PT Edukasi Bangsa",
      slug: "pt-edukasi-bangsa",
      phone: "0615550144",
      email: "rekrutmen@edukasibangsa.id",
      logo: LOGO("EB", "2563eb"),
      description:
        "Lembaga pendidikan yang menjalankan sekolah, bimbingan belajar, dan kelas online.",
      industry: "Education",
      city: "Kota Medan",
      latitude: 3.5952,
      longitude: 98.6722,
      website: "https://edukasibangsa.id",
    },
    jobs: [
      {
        jobTitle: "Mathematics Teacher",
        description:
          "<p>Mengajar matematika tingkat SMA dan menyusun modul latihan soal.</p>",
        category: "education",
        city: "Kota Medan",
        province: "Sumatera Utara",
        latitude: 3.5952,
        longitude: 98.6722,
        salaryMin: 4000000,
        salaryMax: 7000000,
        tags: ["Teaching", "Mathematics", "Curriculum"],
        deadline: new Date("2027-03-08"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Full-time",
        workMode: "On-site",
      },
      {
        jobTitle: "Curriculum Developer",
        description:
          "<p>Merancang kurikulum kelas online dan mengevaluasi hasil belajar siswa.</p>",
        category: "education",
        city: "Kota Medan",
        province: "Sumatera Utara",
        latitude: 3.5952,
        longitude: 98.6722,
        salaryMin: 6000000,
        salaryMax: 10000000,
        tags: ["Curriculum", "Instructional Design", "Assessment"],
        deadline: new Date("2027-03-27"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Full-time",
        workMode: "Remote",
      },
      {
        jobTitle: "Student Success Advisor",
        description:
          "<p>Mendampingi siswa selama program belajar dan menangani kendala mereka.</p>",
        category: "education",
        city: "Kota Medan",
        province: "Sumatera Utara",
        latitude: 3.5952,
        longitude: 98.6722,
        salaryMin: 5000000,
        salaryMax: 8000000,
        tags: ["Advising", "Communication", "CRM"],
        deadline: new Date("2027-02-25"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Contract",
        workMode: "Hybrid",
      },
    ],
  },
  {
    admin: {
      fullName: "Luh Ayu Prameswari",
      email: "ayu@niagafinansial.id",
      password: "Admin123!",
      phone: "086677889900",
    },
    company: {
      name: "PT Niaga Finansial",
      slug: "pt-niaga-finansial",
      phone: "0361550133",
      email: "talent@niagafinansial.id",
      logo: LOGO("NF", "ca8a04"),
      description:
        "Perusahaan jasa keuangan digital yang berfokus pada pembayaran dan pembiayaan UMKM.",
      industry: "Finance",
      city: "Kota Denpasar",
      latitude: -8.6705,
      longitude: 115.2126,
      website: "https://niagafinansial.id",
    },
    jobs: [
      {
        jobTitle: "Financial Analyst",
        description:
          "<p>Menyusun proyeksi keuangan bulanan dan analisis kinerja portofolio.</p>",
        category: "finance",
        city: "Kota Denpasar",
        province: "Bali",
        latitude: -8.6705,
        longitude: 115.2126,
        salaryMin: 10000000,
        salaryMax: 15000000,
        tags: ["Financial Modeling", "Excel", "Reporting"],
        deadline: new Date("2027-03-19"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Full-time",
        workMode: "On-site",
        isFeatured: true,
      },
      {
        jobTitle: "Risk & Compliance Officer",
        description:
          "<p>Memantau kepatuhan operasional terhadap regulasi jasa keuangan.</p>",
        category: "finance",
        city: "Kota Denpasar",
        province: "Bali",
        latitude: -8.6705,
        longitude: 115.2126,
        salaryMin: 12000000,
        salaryMax: 18000000,
        tags: ["Risk Management", "Compliance", "Audit"],
        deadline: new Date("2027-03-24"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Full-time",
        workMode: "Hybrid",
      },
      {
        jobTitle: "Customer Success Specialist",
        description:
          "<p>Membantu merchant mengadopsi produk pembayaran dan menyelesaikan kendala.</p>",
        category: "customer-service",
        city: "Kota Denpasar",
        province: "Bali",
        latitude: -8.6705,
        longitude: 115.2126,
        salaryMin: 5000000,
        salaryMax: 8000000,
        tags: ["Customer Support", "Communication", "Zendesk"],
        deadline: new Date("2027-03-05"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Full-time",
        workMode: "Remote",
      },
      {
        jobTitle: "Payroll Administrator",
        description:
          "<p>Mengelola proses payroll bulanan dan administrasi karyawan.</p>",
        category: "finance",
        city: "Kota Denpasar",
        province: "Bali",
        latitude: -8.6705,
        longitude: 115.2126,
        salaryMin: 3000000,
        salaryMax: 5000000,
        tags: ["Payroll", "Administration", "Excel"],
        deadline: new Date("2027-02-22"),
        isPublished: true,
        hasPreSelectionTest: false,
        employmentType: "Internship",
        workMode: "On-site",
      },
    ],
  },
];

export const getDeveloperSeedData = () => ({
  fullName: "Developer HireHub",
  email: "developer@hirehub.id",
  password: "Developer123!",
  phone: "089900112233",
});

export const buildApplicantSeedItem = (i: number) => ({
  fullName: `Kandidat Pelamar ${i + 1}`,
  email: `pelamar${i + 1}@mail.com`,
  password: "Password123!",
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
      address: `Jl. Melati No. ${i + 1}, ${CITIES[i % CITIES.length]}`,
      city: CITIES[i % CITIES.length],
    },
  },
});

export const getApplicantsSeedData = () =>
  Array.from({ length: 15 }, (_, idx) => buildApplicantSeedItem(idx));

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

export const buildApplicationSeedItem = (
  userId: bigint,
  jobPostingId: bigint,
  i: number,
) => ({
  userId,
  jobPostingId,
  cvUrl: `https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf?kandidat=${i + 1}`,
  expectedSalary: 8500000 + (i % 7) * 1500000,
  status: STATUSES[i % STATUSES.length],
  rejectionReason:
    STATUSES[i % STATUSES.length] === "REJECTED"
      ? "Pengalaman teknis belum sesuai kebutuhan posisi saat ini."
      : null,
  testScore: 60 + ((i * 7) % 40),
  isPriority: i % 3 === 0,
});
