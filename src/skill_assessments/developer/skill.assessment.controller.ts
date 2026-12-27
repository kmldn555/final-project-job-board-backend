import { Request, Response } from "express";
import {
  createAssessmentService,
  deleteAssessmentService,
  getAssessmentDetailService,
  getAssessmentsService,
  updateAssessmentService,
} from "./skill.assessment.service.js";
import {
  AssessmentQueryParams,
  UpdateAssessmentRequestInput,
} from "./skill.assessment.validator.js";
import { ApiError } from "../../utils/api-error.js";

export const getAssessmentsController = async (req: Request, res: Response) => {
  const query = res.locals.validatedQuery as AssessmentQueryParams;

  const result = await getAssessmentsService(query);

  res.status(200).send(result);
};

export const createAssessmentController = async (
  req: Request,
  res: Response,
) => {
  const userId = BigInt(req.user!.userId);
  const data = req.body;
  const file = req.file;

  const result = await createAssessmentService(userId, data, file);

  res
    .status(201)
    .json(
      JSON.parse(
        JSON.stringify(result, (_key, value) =>
          typeof value === "bigint" ? value.toString() : value,
        ),
      ),
    );
};

//fitur edit assesment

export const getAssessmentDetailController = async (
  req: Request,
  res: Response,
) => {
  const idParam = req.params.id;

  if (typeof idParam !== "string" || !/^\d+$/.test(idParam)) {
    throw new ApiError("Invalid assessment ID", 400);
  }

  const id = BigInt(idParam);
  const result = await getAssessmentDetailService(id);

  res
    .status(200)
    .json(
      JSON.parse(
        JSON.stringify(result, (_key, value) =>
          typeof value === "bigint" ? value.toString() : value,
        ),
      ),
    );
};

// untuk update skill assessment

export const updateAssessmentController = async (
  req: Request,
  res: Response,
) => {
  const idParam = req.params.id;

  if (typeof idParam !== "string" || !/^\d+$/.test(idParam)) {
    throw new ApiError("Invalid assessment ID", 400);
  }

  const id = BigInt(idParam);
  const data = req.body as UpdateAssessmentRequestInput;
  const file = req.file;

  const result = await updateAssessmentService(id, data, file);

  res
    .status(200)
    .json(
      JSON.parse(
        JSON.stringify(result, (_key, value) =>
          typeof value === "bigint" ? value.toString() : value,
        ),
      ),
    );
};

// untuk delete skill assessment
export const deleteAssessmentController = async (
  req: Request,
  res: Response,
) => {
  const idParam = req.params.id;

  if (typeof idParam !== "string" || !/^\d+$/.test(idParam)) {
    throw new ApiError("Invalid assessment ID", 400);
  }

  const id = BigInt(idParam);

  const result = await deleteAssessmentService(id);

  res.status(200).json(result);
};
