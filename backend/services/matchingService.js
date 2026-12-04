const User = require('../models/User');
const Review = require('../models/Review');
const Project = require('../models/Project');
const { normalizeCategoryName } = require('../config/categories');

const SKILL_ALIASES = {
  reactjs: 'react',
  'react.js': 'react',
  nodejs: 'node.js',
  node: 'node.js',
  expressjs: 'express',
  'express.js': 'express',
  mongo: 'mongodb',
  nextjs: 'next.js',
  vuejs: 'vue',
  'vue.js': 'vue',
  ts: 'typescript',
  js: 'javascript',
  py: 'python',
  postgres: 'postgresql',
  tailwind: 'tailwindcss',
  'tailwind css': 'tailwindcss',
};

const EXPERIENCE_RANK = { entry: 1, intermediate: 2, expert: 3 };

function normalizeSkill(skill) {
  const cleaned = String(skill || '').trim().toLowerCase();
  return SKILL_ALIASES[cleaned] || cleaned;
}

async function getFreelancerStatsMap(freelancerIds) {
  if (!freelancerIds.length) return new Map();

  const [reviewStats, projectStats] = await Promise.all([
    Review.aggregate([
      { $match: { freelancerId: { $in: freelancerIds } } },
      {
        $group: {
          _id: '$freelancerId',
          averageRating: { $avg: '$rating' },
          totalReviews: { $sum: 1 },
        },
      },
    ]),
    Project.aggregate([
      { $match: { assignedFreelancerId: { $in: freelancerIds }, status: 'Completed' } },
      {
        $group: {
          _id: '$assignedFreelancerId',
          completedProjects: { $sum: 1 },
        },
      },
    ]),
  ]);

  const map = new Map();
  for (const id of freelancerIds) {
    map.set(id.toString(), { averageRating: 0, totalReviews: 0, completedProjects: 0 });
  }
  for (const r of reviewStats) {
    const key = r._id.toString();
    const cur = map.get(key) || { averageRating: 0, totalReviews: 0, completedProjects: 0 };
    cur.averageRating = Number(r.averageRating.toFixed(1));
    cur.totalReviews = r.totalReviews;
    map.set(key, cur);
  }
  for (const p of projectStats) {
    const key = p._id.toString();
    const cur = map.get(key) || { averageRating: 0, totalReviews: 0, completedProjects: 0 };
    cur.completedProjects = p.completedProjects;
    map.set(key, cur);
  }
  return map;
}

async function matchFreelancersForProject(project, limit = 6) {
  const required = (project.requiredSkills || []).filter(Boolean);
  const normalizedRequired = required.map((s) => ({
    raw: s,
    norm: normalizeSkill(s),
  }));
  const projectCategory = normalizeCategoryName(project.category || '');
  const projectExpRank = EXPERIENCE_RANK[project.experienceLevel || 'intermediate'] || 2;

  const freelancers = await User.find({
    role: 'freelancer',
    isSuspended: { $ne: true },
  })
    .select(
      'name email profileImage title primaryCategory bio skills experience experienceLevel hourlyRate availability location isVerified createdAt'
    )
    .lean();

  if (!freelancers.length) return [];

  const statsMap = await getFreelancerStatsMap(freelancers.map((f) => f._id));

  const scored = freelancers.map((freelancer) => {
    const fSkills = (freelancer.skills || []).map((s) => ({
      raw: s,
      norm: normalizeSkill(s),
    }));
    const fSkillNormSet = new Set(fSkills.map((s) => s.norm));

    const matchedSkills = [];
    const missingSkills = [];

    for (const reqSkill of normalizedRequired) {
      if (fSkillNormSet.has(reqSkill.norm)) {
        matchedSkills.push(reqSkill.raw);
      } else {
        missingSkills.push(reqSkill.raw);
      }
    }

    const stats = statsMap.get(freelancer._id.toString()) || {
      averageRating: 0,
      totalReviews: 0,
      completedProjects: 0,
    };

    const reqCount = Math.max(normalizedRequired.length, 1);
    const skillOverlapRatio = matchedSkills.length / reqCount;
    const skillPoints = skillOverlapRatio * 55; // 55%

    const categoryMatch =
      Boolean(projectCategory) &&
      normalizeCategoryName(freelancer.primaryCategory || '').toLowerCase() ===
        projectCategory.toLowerCase();
    const categoryPoints = categoryMatch ? 15 : 0; // 15%

    const fExpRank = EXPERIENCE_RANK[freelancer.experienceLevel || 'intermediate'] || 2;
    const experiencePoints = fExpRank >= projectExpRank ? 10 : fExpRank === projectExpRank - 1 ? 5 : 0; // 10%

    const ratingPoints = stats.averageRating > 0 ? (stats.averageRating / 5) * 10 : 0; // 10%
    const completionPoints = Math.min(stats.completedProjects, 5) * 2; // 10%

    const rawScore =
      matchedSkills.length > 0 || categoryMatch
        ? skillPoints + categoryPoints + experiencePoints + ratingPoints + completionPoints
        : Math.min(20, experiencePoints * 0.5 + ratingPoints * 0.5 + completionPoints * 0.5);

    const matchScore = Math.min(100, Math.round(rawScore));

    const reasons = [];
    if (matchedSkills.length > 0) {
      reasons.push(`Matches ${matchedSkills.length}/${normalizedRequired.length} skills (${matchedSkills.join(', ')})`);
    } else {
      reasons.push(`0/${normalizedRequired.length} direct skill overlap`);
    }
    if (categoryMatch) reasons.push(`Specializes in ${projectCategory}`);
    if (experiencePoints === 10) reasons.push(`Meets ${project.experienceLevel || 'intermediate'} level`);
    if (stats.averageRating > 0) reasons.push(`${stats.averageRating}★ rating`);
    if (stats.completedProjects > 0) reasons.push(`${stats.completedProjects} completed`);

    return {
      freelancer: {
        ...freelancer,
        averageRating: stats.averageRating,
        totalReviews: stats.totalReviews,
        completedProjects: stats.completedProjects,
      },
      matchScore,
      matchedSkills,
      missingSkills,
      matchBreakdown: {
        skillPoints: Math.round(skillPoints),
        categoryPoints,
        experiencePoints,
        ratingPoints: Math.round(ratingPoints),
        completionPoints,
      },
      explanation: reasons.join(' • '),
    };
  });

  scored.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    if (b.matchedSkills.length !== a.matchedSkills.length) {
      return b.matchedSkills.length - a.matchedSkills.length;
    }
    return (b.freelancer.averageRating || 0) - (a.freelancer.averageRating || 0);
  });

  return scored.slice(0, limit);
}

module.exports = {
  normalizeSkill,
  getFreelancerStatsMap,
  matchFreelancersForProject,
};
