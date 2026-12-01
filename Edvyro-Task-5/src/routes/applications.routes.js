const express = require("express");
const { createApplicationsController } = require("../controllers/applications.controller");

function createApplicationsRouter(db, submitLimiter) {
  const router = express.Router();
  const controller = createApplicationsController(db);

  router.post("/", submitLimiter, controller.submitApplication);

  return router;
}

module.exports = {
  createApplicationsRouter,
};
