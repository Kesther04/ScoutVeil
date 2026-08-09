import { competitorRepository } from "./competitor.repository";
import { AppError } from "../../shared/utils/appError";
import type { CreateCompetitorInput, UpdateCompetitorInput } from "./competitor.types";

export const competitorService = {
  async getAllCompetitors(userId: string) {
    return competitorRepository.findAll(userId);
  },

  async getCompetitorById(id: string, userId: string) {
    const competitor = await competitorRepository.findById(id, userId);
    if (!competitor) {
      throw new AppError("Competitor not found", 404);
    }
    return competitor;
  },

  async createCompetitor(userId: string, input: CreateCompetitorInput) {
    // Check if THIS specific user already added this domain
    const existing = await competitorRepository.findByDomain(userId, input.domain);
    if (existing) {
      throw new AppError("You have already added a competitor with this domain", 400);
    }
    return competitorRepository.create(userId, input);
  },

  async updateCompetitor(id: string, userId: string, input: UpdateCompetitorInput) {
    // Ensures competitor belongs to the user before attempting update
    const competitor = await this.getCompetitorById(id, userId);

    // If changing domain, verify the user doesn't already have another entry for that domain
    if (input.domain && input.domain.toLowerCase() !== competitor.domain.toLowerCase()) {
      const existing = await competitorRepository.findByDomain(userId, input.domain);
      if (existing) {
        throw new AppError("You have already added a competitor with this domain", 400);
      }
    }

    return competitorRepository.update(id, input);
  },

  async deleteCompetitor(id: string, userId: string) {
    // Ensures competitor belongs to the user before deleting
    await this.getCompetitorById(id, userId);
    return competitorRepository.delete(id);
  },
};