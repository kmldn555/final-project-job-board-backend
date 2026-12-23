// [BE] src/services/publicCompany.service.ts
import { ApiError } from "../utils/api-error.js";
import { buildPaginationMeta } from "../utils/response.util.js";
import * as companyRepo from "../repositories/publicCompany.repository.js";
import type {
  CompanyRating,
  CompanyWithJobCount,
} from "../repositories/publicCompany.repository.js";
import type { PublicCompanyQuery } from "../validators/publicJob.validator.js";

const EXCERPT_LENGTH = 180;

const stripHtml = (value: string | null): string => {
  if (!value) return "";

  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
};

const excerptOf = (value: string | null): string | null => {
  const text = stripHtml(value);

  if (!text) return null;
  if (text.length <= EXCERPT_LENGTH) return text;

  return `${text.slice(0, EXCERPT_LENGTH).trimEnd()}…`;
};

const ratingFor = (ratings: CompanyRating[], companyId: bigint) =>
  ratings.find((rating) => rating.companyId === companyId);

const serializeCompanyCard = (
  company: CompanyWithJobCount,
  rating: CompanyRating | undefined,
) => ({
  id: company.id.toString(),
  name: company.name,
  slug: company.slug,
  logo: company.logo,
  industry: company.industry,
  city: company.city,
  website: company.website,
  descriptionExcerpt: excerptOf(company.description),
  activeJobCount: company._count.jobPostings,
  rating: {
    average: rating?.average ?? null,
    reviewCount: rating?.reviewCount ?? 0,
  },
});

type CompanyCardWithDate = ReturnType<typeof serializeCompanyCard> & {
  createdAt: Date;
};

const compareCards = (
  sort: PublicCompanyQuery["sort"],
) => (a: CompanyCardWithDate, b: CompanyCardWithDate) => {
  if (sort === "newest") {
    return b.createdAt.getTime() - a.createdAt.getTime();
  }

  if (sort === "jobs") {
    return b.activeJobCount - a.activeJobCount;
  }

  if (sort === "rating") {
    return (
      (b.rating.average ?? -1) - (a.rating.average ?? -1) ||
      b.rating.reviewCount - a.rating.reviewCount
    );
  }

  return a.name.localeCompare(b.name, "id");
};

export const listPublicCompaniesService = async (
  query: PublicCompanyQuery,
) => {
  const now = new Date();
  const companies = await companyRepo.findCompaniesWithJobCount(
    companyRepo.buildCompanyWhere(query),
    now,
  );
  const ratings = await companyRepo.findCompanyRatings(
    companies.map((company) => company.id),
  );

  const cards: CompanyCardWithDate[] = companies
    .map((company) => ({
      ...serializeCompanyCard(company, ratingFor(ratings, company.id)),
      createdAt: company.createdAt,
    }))
    .sort(compareCards(query.sort));

  const start = (query.page - 1) * query.limit;
  const items = cards
    .slice(start, start + query.limit)
    .map(({ createdAt: _createdAt, ...card }) => card);

  return {
    items,
    meta: buildPaginationMeta(cards.length, query.page, query.limit),
  };
};

export const getPublicCompanyDetailService = async (slug: string) => {
  const now = new Date();
  const company = await companyRepo.findCompanyBySlug(slug, now);

  if (!company) throw new ApiError("Perusahaan tidak ditemukan", 404);

  const [rating] = await companyRepo.findCompanyRatings([company.id]);

  return {
    id: company.id.toString(),
    name: company.name,
    slug: company.slug,
    logo: company.logo,
    description: company.description,
    industry: company.industry,
    city: company.city,
    website: company.website,
    email: company.email,
    phone: company.phone,
    latitude: company.latitude === null ? null : Number(company.latitude),
    longitude: company.longitude === null ? null : Number(company.longitude),
    activeJobCount: company._count.jobPostings,
    rating: {
      average: rating?.average ?? null,
      reviewCount: rating?.reviewCount ?? 0,
      culture: rating?.culture ?? null,
      workLife: rating?.workLife ?? null,
      facilities: rating?.facilities ?? null,
      career: rating?.career ?? null,
    },
  };
};
