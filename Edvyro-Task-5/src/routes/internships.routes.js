const express = require("express");
const { createInternshipsController } = require("../controllers/internships.controller");

function createInternshipsRouter(db) {
  const router = express.Router();
  const controller = createInternshipsController(db);

  router.get("/", controller.listInternships);
  router.get("/:id", controller.getInternshipById);
  router.post("/", controller.createInternship);
  router.put("/:id", controller.replaceInternship);
  router.patch("/:id", controller.patchInternship);
  router.delete("/:id", controller.deleteInternship);

  return router;
}

module.exports = {
  createInternshipsRouter,
};
