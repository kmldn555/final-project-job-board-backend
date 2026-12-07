import express from "express";
import cors from "cors";
import { globalError } from "./utils/errors.js";
import { companyReviewRoutes } from "./company_review/company.review.route.js";

const PORT = 8000;


const app = express();

// Middleware
app.use(cors());
app.use(express.json());

//entry point
app.use("/api/companies", companyReviewRoutes);

// error
app.use(globalError);

app.listen(PORT, () => {
  console.log(`Server running on port : ${PORT}`);
});
