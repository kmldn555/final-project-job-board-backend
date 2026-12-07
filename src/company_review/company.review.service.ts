import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import { ApiError } from "../utils/api-error.js";
import type {
  CompanyReviewQueryParams,
  CreateCompanyReviewInput,
} from "./company.review.validator.js";

// Mengambil data lamaran yg diterima
export const getAcceptedApplicationsService = async (
  companySlug: string,
  userId: bigint,
) => {
  // Cari company by slug
  const company = await prisma.company.findUnique({
    where: {
      slug: companySlug,
    },
    select: {
      id: true,
    },
  });

  // cek company ada atau engga
  if (!company) {
    throw new ApiError("Company not found", 404);
  }

  const applications = await prisma.jobApplication.findMany({
    where: {
      userId,
      status: "ACCEPTED",
      jobPosting: {
        companyId: company.id,
      },
    },
    select: {
      id: true,
      jobPosting: {
        select: {
          jobTitle: true,
        },
      },
    },
  });

  return {
    data: applications.map((application) => ({
      id: application.id.toString(),
      jobTitle: application.jobPosting.jobTitle,
    })),
  };
};

// membuat company review
export const createCompanyReviewService = async (
  companySlug: string,
  userId: bigint,
  data: CreateCompanyReviewInput,
) => {
  // cari company by slug
  const company = await prisma.company.findUnique({
    where: {
      slug: companySlug,
    },
    select: {
      id: true,
    },
  });

  if (!company) {
    throw new ApiError("Company not found", 404);
  }

  // cari job application yg dipilih
  const application = await prisma.jobApplication.findUnique({
    where: {
      id: BigInt(data.jobApplicationId),
    },
    select: {
      userId: true,
      status: true,
      jobPosting: {
        select: {
          companyId: true,
          jobTitle: true,
        },
      },
    },
  });

  if (!application) {
    throw new ApiError("Job application not found", 404);
  }

  // Verify application ownership
  if (application.userId !== userId) {
    throw new ApiError("You are not authorized to use this application", 403);
  }

  // Verify application status
  if (application.status !== "ACCEPTED") {
    throw new ApiError("Job application has not been accepted", 403);
  }

  // Verify company ownership
  if (application.jobPosting.companyId !== company.id) {
    throw new ApiError("Job application does not belong to this company", 400);
  }

  // Check existing review
  const existingReview = await prisma.companyReview.findUnique({
    where: {
      companyId_userId: {
        companyId: company.id,
        userId,
      },
    },
  });

  if (existingReview) {
    throw new ApiError("You have already reviewed this company", 409);
  }

  // Create company review
  const review = await prisma.companyReview.create({
    data: {
      companyId: company.id,
      userId,
      jobApplicationId: BigInt(data.jobApplicationId),
      jobTitle: application.jobPosting.jobTitle,
      salaryMin: data.salaryMin,
      salaryMax: data.salaryMax,
      ratingCulture: data.ratingCulture,
      ratingWorkLife: data.ratingWorkLife,
      ratingFacilities: data.ratingFacilities,
      ratingCareer: data.ratingCareer,
      reviewForCompany: data.reviewForCompany,
      adviceForManagement: data.adviceForManagement,
    },
    select: {
      id: true,
      jobTitle: true,
    },
  });

  return {
    data: {
      id: review.id.toString(),
      jobTitle: review.jobTitle,
    },
  };
};

export const updateCompanyReviewService = async (
  companySlug: string,
  userId: bigint,
  data: CreateCompanyReviewInput,
) => {
  // 1. cari company by slug
  const company = await prisma.company.findUnique({
    where: {
      slug: companySlug,
    },
    select: {
      id: true,
    },
  });

  if (!company) {
    throw new ApiError("Company not found", 404);
  }

  // 2. cari review
  const existingReview = await prisma.companyReview.findUnique({
    where: {
      companyId_userId: {
        companyId: company.id,
        userId,
      },
    },
  });

  if (!existingReview) {
    throw new ApiError("Company review not found", 404);
  }

  // 3. cari job application yg dipilih
  const application = await prisma.jobApplication.findUnique({
    where: {
      id: BigInt(data.jobApplicationId),
    },
    select: {
      userId: true,
      status: true,
      jobPosting: {
        select: {
          companyId: true,
          jobTitle: true,
        },
      },
    },
  });

  if (!application) {
    throw new ApiError("Job application not found", 404);
  }

  // Verify application ownership
  if (application.userId !== userId) {
    throw new ApiError("You are not authorized to use this application", 403);
  }

  // Verify application status
  if (application.status !== "ACCEPTED") {
    throw new ApiError("Job application has not been accepted", 403);
  }

  // Verify company ownership
  if (application.jobPosting.companyId !== company.id) {
    throw new ApiError("Job application does not belong to this company", 400);
  }

  const updatedReview = await prisma.companyReview.update({
    where: {
      companyId_userId: {
        companyId: company.id,
        userId,
      },
    },
    data: {
      jobApplicationId: BigInt(data.jobApplicationId),
      jobTitle: application.jobPosting.jobTitle,
      salaryMin: data.salaryMin,
      salaryMax: data.salaryMax,
      ratingCulture: data.ratingCulture,
      ratingWorkLife: data.ratingWorkLife,
      ratingFacilities: data.ratingFacilities,
      ratingCareer: data.ratingCareer,
      reviewForCompany: data.reviewForCompany,
      adviceForManagement: data.adviceForManagement,
    },
    select: {
      id: true,
      jobTitle: true,
    },
  });

  return {
    message: "Company review updated successfully",
    review: {
      ...updatedReview,
      id: updatedReview.id.toString(),
    },
  };
};

// get data review company

export const getCompanyReviewsService = async (
  companySlug: string,
  query: CompanyReviewQueryParams,
) => {
  // 1. cari company by slug
  const company = await prisma.company.findUnique({
    where: {
      slug: companySlug,
    },
    select: {
      id: true,
      name: true,
      slug: true,
      logo: true,
      description: true,
      city: true,
      phone: true,
      website: true,
    },
  });

  if (!company) {
    throw new ApiError("Company not found", 404);
  }

  const positions = await prisma.companyReview.findMany({
    where: {
      companyId: company.id,
    },
    select: {
      jobTitle: true,
    },
    distinct: ["jobTitle"],
    orderBy: {
      jobTitle: "desc",
    },
  });

  const summary = await prisma.companyReview.aggregate({
    where: {
      companyId: company.id,
    },
    _count: {
      _all: true,
    },
    _avg: {
      ratingCulture: true,
      ratingWorkLife: true,
      ratingFacilities: true,
      ratingCareer: true,
    },
  });

  const ratingDistributionRaw = await prisma.$queryRaw<
    { range: string; count: bigint }[]
  >(
    Prisma.sql`
    SELECT
      CASE
        WHEN ("ratingCulture" + "ratingWorkLife" + "ratingFacilities" + "ratingCareer") / 4.0 >= 4 THEN '4-5'
        WHEN ("ratingCulture" + "ratingWorkLife" + "ratingFacilities" + "ratingCareer") / 4.0 >= 3 THEN '3-4'
        WHEN ("ratingCulture" + "ratingWorkLife" + "ratingFacilities" + "ratingCareer") / 4.0 >= 2 THEN '2-3'
        ELSE '1-2'
      END AS range,
      COUNT(*) AS count
    FROM company_reviews
    WHERE "companyId" = ${company.id}
    GROUP BY range
  `,
  );

  const totalReviews = summary._count._all;

  const ratingDistribution = ["4-5", "3-4", "2-3", "1-2"].map((range) => {
    const count = Number(
      ratingDistributionRaw.find((item) => item.range === range)?.count ?? 0,
    );

    return {
      range,
      count,
      percentage:
        totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0,
    };
  });

  const ratingRanges = {
    "4-5": { min: 4, max: 5 },
    "3-4": { min: 3, max: 4 },
    "2-3": { min: 2, max: 3 },
    "1-2": { min: 1, max: 2 },
  };

  const ratingRange = query.rating ? ratingRanges[query.rating] : null;

  const ratingFilter = query.rating
    ? await prisma.$queryRaw<{ id: bigint }[]>(
        Prisma.sql`
        SELECT id
        FROM company_reviews
        WHERE "companyId" = ${company.id}
        AND (
          "ratingCulture" +
          "ratingWorkLife" +
          "ratingFacilities" +
          "ratingCareer"
        ) / 4.0 >= ${ratingRange!.min}
        ${
          query.rating !== "4-5"
            ? Prisma.sql`AND (
          "ratingCulture" +
          "ratingWorkLife" +
          "ratingFacilities" +
          "ratingCareer"
              ) / 4.0 < ${ratingRange!.max}`
            : Prisma.empty
        }
      `,
      )
    : null;

  const reviewWhere = {
    companyId: company.id,
    AND: [
      ...(query.search
        ? [
            {
              jobTitle: {
                contains: query.search,
                mode: "insensitive" as const,
              },
            },
          ]
        : []),
      ...(query.position ? [{ jobTitle: query.position }] : []),
    ],
    ...(ratingFilter && {
      id: {
        in: ratingFilter.map((review) => review.id),
      },
    }),
  };

  const reviews = await prisma.companyReview.findMany({
    where: reviewWhere,
    select: {
      id: true,
      jobTitle: true,
      salaryMin: true,
      salaryMax: true,
      ratingCulture: true,
      ratingWorkLife: true,
      ratingFacilities: true,
      ratingCareer: true,
      reviewForCompany: true,
      adviceForManagement: true,
      createdAt: true,
    },
    orderBy: {
      createdAt: "desc",
    },
    skip: (query.page - 1) * query.take,
    take: query.take,
  });

  const formattedReviews = reviews.map((review) => ({
    ...review,
    id: review.id.toString(),
    overallRating:
      (review.ratingCulture +
        review.ratingWorkLife +
        review.ratingFacilities +
        review.ratingCareer) /
      4,
  }));

  const totalItems = await prisma.companyReview.count({
    where: reviewWhere,
  });

  const totalPages = Math.ceil(totalItems / query.take);

  const overallRating =
    totalReviews > 0
      ? ((summary._avg.ratingCulture ?? 0) +
          (summary._avg.ratingWorkLife ?? 0) +
          (summary._avg.ratingFacilities ?? 0) +
          (summary._avg.ratingCareer ?? 0)) /
        4
      : 0;

  const avgRatingCulture = summary._avg.ratingCulture ?? 0;
  const avgRatingWorkLife = summary._avg.ratingWorkLife ?? 0;
  const avgRatingFacilities = summary._avg.ratingFacilities ?? 0;
  const avgRatingCareer = summary._avg.ratingCareer ?? 0;

  return {
    company: {
      name: company.name,
      slug: company.slug,
      logo: company.logo,
      description: company.description,
      city: company.city,
      phone: company.phone,
      website: company.website,
    },
    summary: {
      totalReviews,
      overallRating,
      avgRatingCulture,
      avgRatingWorkLife,
      avgRatingFacilities,
      avgRatingCareer,
      ratingDistribution,
    },
    positions: positions.map((item) => item.jobTitle),
    reviews: formattedReviews,
    pagination: {
      page: query.page,
      take: query.take,
      totalItems,
      totalPages,
    },
  };
};
