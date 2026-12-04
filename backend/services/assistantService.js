const OpenAI = require('openai');
const config = require('../config/env');
const { DEFAULT_CATEGORIES } = require('../config/categories');
const Project = require('../models/Project');
const Service = require('../models/Service');
const User = require('../models/User');
const Category = require('../models/Category');

let groqClient = null;
function getGroqClient() {
  if (!config.groqApiKey || config.groqApiKey.startsWith('your_')) {
    return null;
  }
  if (!groqClient) {
    groqClient = new OpenAI({
      apiKey: config.groqApiKey,
      baseURL: config.groqBaseUrl || 'https://api.groq.com/openai/v1',
      timeout: 15000,
      maxRetries: 1,
    });
  }
  return groqClient;
}

function formatGroqError(err) {
  const status = err?.status || err?.response?.status || '';
  const code = err?.code || err?.error?.code || '';
  if (status === 401) return 'Invalid Groq API key (401).';
  if (status === 429) return 'Groq rate limit or quota reached (429).';
  if (status === 400 || status === 404) return `Groq model or request error (${status}).`;
  if (code === 'ETIMEDOUT' || err?.name === 'APIConnectionTimeoutError') return 'Groq request timed out.';
  return err?.message ? String(err.message).slice(0, 140) : 'Groq service unavailable.';
}

function getCategoryTemplate(categoryName) {
  const match = DEFAULT_CATEGORIES.find(
    (c) => c.name.toLowerCase() === String(categoryName || '').toLowerCase()
  );
  return (
    match || {
      name: categoryName || 'General Services',
      description: 'Structured freelance project deliverables and milestone checkpoints.',
      suggestedSkills: ['Project Management', 'Communication', 'Quality Assurance', 'Documentation'],
    }
  );
}

function generateFallbackProjectTemplate({
  title,
  category = 'Web Development',
  requiredSkills = [],
  budget = null,
  duration = '',
  briefNotes = '',
}) {
  const catMeta = getCategoryTemplate(category);
  const cleanedSkills = Array.isArray(requiredSkills)
    ? requiredSkills.map((s) => String(s).trim()).filter(Boolean)
    : String(requiredSkills || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  const effectiveSkills = cleanedSkills.length ? cleanedSkills : catMeta.suggestedSkills.slice(0, 5);
  const effectiveDuration =
    duration && String(duration).trim() ? String(duration).trim() : '2-4 weeks';
  const budgetLine =
    budget && Number(budget) > 0
      ? `Target Budget: ₹${Number(budget).toLocaleString('en-IN')} | Estimated Timeline: ${effectiveDuration}`
      : `Estimated Timeline: ${effectiveDuration}`;

  const description = [
    `Project Overview:\nWe are seeking an experienced ${catMeta.name} specialist for "${title}". ${catMeta.description}`,
    briefNotes ? `\nSpecific Context:\n${briefNotes}` : '',
    `\nKey Deliverables:\n- Kickoff milestone plan confirming scope, format, and acceptance criteria.\n- Core ${catMeta.name} deliverables produced to commercial quality standards.\n- Final review, revisions, and clean handover documentation.`,
    `\nRequired Skills & Expectations:\n- Proven experience with ${effectiveSkills.join(', ')}.\n- Clear communication and timely milestone updates.\n- ${budgetLine}.`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    description,
    suggestedSkills: catMeta.suggestedSkills.slice(0, 6),
    estimatedDuration: effectiveDuration,
    provider: 'template-fallback',
  };
}

function generateFallbackProposalTemplate({
  projectTitle,
  projectDescription = '',
  requiredSkills = [],
  proposedBudget = null,
  estimatedDuration = '',
  freelancerName = 'Freelancer',
  freelancerTitle = '',
  freelancerExperience = '',
  freelancerSkills = [],
  roughDraft = '',
  templateStyle = 'structured',
}) {
  const reqList = Array.isArray(requiredSkills) ? requiredSkills : [];
  const fList = Array.isArray(freelancerSkills) ? freelancerSkills : [];
  const matchedSkills = reqList.filter((req) =>
    fList.some((fs) => fs.toLowerCase() === req.toLowerCase())
  );
  const highlightSkills = matchedSkills.length ? matchedSkills : fList.slice(0, 4);

  const budgetNote =
    proposedBudget && Number(proposedBudget) > 0
      ? `at ₹${Number(proposedBudget).toLocaleString('en-IN')}`
      : 'within your budget';
  const durationNote = estimatedDuration ? `in ${estimatedDuration}` : 'on your timeline';

  let coverLetter = '';
  if (templateStyle === 'concise') {
    coverLetter = [
      `Hi, I'm ${freelancerName}${freelancerTitle ? ` (${freelancerTitle})` : ''}, and I can deliver "${projectTitle}" ${durationNote} ${budgetNote}.`,
      highlightSkills.length
        ? `\nMy experience with ${highlightSkills.join(', ')} matches your requirements.`
        : '',
      roughDraft ? `\nApproach notes: ${roughDraft}` : '',
      `\nI provide structured milestone updates and thorough final quality checks. Let's connect to discuss kickoff!`,
    ]
      .filter(Boolean)
      .join('\n');
  } else if (templateStyle === 'technical') {
    const snippet = projectDescription
      ? `Regarding "${projectDescription.slice(0, 100).trim()}${
          projectDescription.length > 100 ? '...' : ''
        }", `
      : '';
    coverLetter = [
      `Hello! ${snippet}here is my execution plan for "${projectTitle}" (${durationNote}, ${budgetNote}).`,
      highlightSkills.length ? `\nRelevant Expertise: ${highlightSkills.join(', ')}.` : '',
      `\n1. Discovery & Milestone Plan: Confirm scope, inputs, and review criteria.\n2. Core Delivery: Execute in tracked milestones with transparent progress updates.\n3. Review & Final Handover: Address revisions and deliver clean final assets.`,
      roughDraft ? `\nAdditional Notes: ${roughDraft}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  } else {
    coverLetter = [
      `Hello! I reviewed "${projectTitle}" and would be excited to partner with you ${durationNote} ${budgetNote}.`,
      highlightSkills.length
        ? `\nRelevant Skills:\n- Hands-on experience with ${highlightSkills.join(', ')}.`
        : '',
      freelancerExperience ? `- ${freelancerExperience}` : '',
      roughDraft ? `\nSpecific Notes:\n${roughDraft}` : '',
      `\nNext Steps:\n1. Align on scope and milestone schedule.\n2. Deliver incremental drafts for feedback.\n3. Finalize and hand over completed work.`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return { coverLetter, matchedSkills, provider: 'template-fallback' };
}

async function generateProjectDraft(params) {
  const client = getGroqClient();
  const catMeta = getCategoryTemplate(params.category);

  if (client && config.nodeEnv !== 'test') {
    try {
      const completion = await client.chat.completions.create({
        model: config.groqModel,
        temperature: 0.6,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You are a freelance project scoping assistant for Freelancer Hub (INR marketplace). Return valid JSON with keys: "description" (130-220 words with Overview, Deliverables, and Expectations), "suggestedSkills" (array of 4-6 concise skills), and "estimatedDuration" (short string like "2-4 weeks"). Never invent prices or fake platform metrics.',
          },
          {
            role: 'user',
            content: JSON.stringify({
              title: params.title,
              category: catMeta.name,
              requiredSkills: params.requiredSkills,
              budget: params.budget,
              duration: params.duration,
              notes: params.briefNotes,
            }),
          },
        ],
      });
      const content = completion.choices?.[0]?.message?.content;
      if (content) {
        const parsed = JSON.parse(content);
        if (parsed.description && Array.isArray(parsed.suggestedSkills)) {
          return {
            description: parsed.description,
            suggestedSkills: parsed.suggestedSkills.slice(0, 6),
            estimatedDuration: parsed.estimatedDuration || params.duration || '2-4 weeks',
            provider: 'groq',
          };
        }
      }
    } catch (err) {
      console.warn('[Groq] Project draft fallback:', formatGroqError(err));
    }
  }

  return generateFallbackProjectTemplate(params);
}

async function improveProposalDraft(params) {
  const client = getGroqClient();
  if (client && config.nodeEnv !== 'test') {
    try {
      const completion = await client.chat.completions.create({
        model: config.groqModel,
        temperature: 0.65,
        messages: [
          {
            role: 'system',
            content:
              'You are a freelance proposal writing assistant for Freelancer Hub. Write a concise, authentic 130-190 word cover letter tailored to the project and the freelancer’s real skills provided in the prompt. Never fabricate fake past clients, fake awards, or invented platform metrics.',
          },
          {
            role: 'user',
            content: JSON.stringify({
              projectTitle: params.projectTitle,
              projectSummary: String(params.projectDescription || '').slice(0, 600),
              requiredSkills: params.requiredSkills,
              proposedBudget: params.proposedBudget,
              estimatedDuration: params.estimatedDuration,
              freelancerName: params.freelancerName,
              freelancerTitle: params.freelancerTitle,
              freelancerSkills: params.freelancerSkills,
              templateStyle: params.templateStyle,
              roughDraft: params.roughDraft,
            }),
          },
        ],
      });
      const text = completion.choices?.[0]?.message?.content?.trim();
      if (text) {
        return {
          coverLetter: text,
          matchedSkills: (params.requiredSkills || []).filter((req) =>
            (params.freelancerSkills || []).some((fs) => fs.toLowerCase() === req.toLowerCase())
          ),
          provider: 'groq',
        };
      }
    } catch (err) {
      console.warn('[Groq] Proposal draft fallback:', formatGroqError(err));
    }
  }

  return generateFallbackProposalTemplate(params);
}

async function getLiveMarketplaceStats() {
  try {
    const [openProjects, totalProjects, publishedServices, freelancers, categories] =
      await Promise.all([
        Project.countDocuments({ status: 'Open', visibility: 'public' }),
        Project.countDocuments({ visibility: 'public', status: { $ne: 'Draft' } }),
        Service.countDocuments({ status: 'published' }),
        User.countDocuments({ role: 'freelancer', isSuspended: { $ne: true } }),
        Category.countDocuments({}),
      ]);
    return {
      openProjects,
      totalProjects,
      publishedServices,
      freelancers,
      categories: categories || DEFAULT_CATEGORIES.length,
    };
  } catch {
    return {
      openProjects: null,
      totalProjects: null,
      publishedServices: null,
      freelancers: null,
      categories: DEFAULT_CATEGORIES.length,
    };
  }
}

function findMatchingCategory(lowerText) {
  const clean = String(lowerText || '').toLowerCase();
  for (const cat of DEFAULT_CATEGORIES) {
    const catName = cat.name.toLowerCase();
    const catSlug = cat.slug.toLowerCase();
    if (clean.includes(catName) || clean.includes(catSlug)) {
      return cat;
    }
    const subMatch = (cat.subdomains || []).find((s) =>
      clean.includes(s.name.toLowerCase())
    );
    if (subMatch) return cat;
  }
  return null;
}

function buildContextualFallbackReply({ message, userRole, pageContext, stats }) {
  const lower = String(message || '').toLowerCase().trim();
  const matchedCat = findMatchingCategory(lower);

  if (
    lower.includes('how many') ||
    lower.includes('stats') ||
    lower.includes('count') ||
    lower.includes('available right now')
  ) {
    if (stats && stats.openProjects !== null) {
      return `Live Freelancer Hub Stats: ${stats.openProjects} open projects (${stats.totalProjects} public projects), ${stats.freelancers} registered freelancers, ${stats.publishedServices} published service packages, and ${stats.categories} domains. Browse them on /projects, /freelancers, and /services.`;
    }
  }

  if (matchedCat) {
    const subs = (matchedCat.subdomains || []).map((s) => s.name).join(', ');
    const skills = (matchedCat.suggestedSkills || []).join(', ');
    return `${matchedCat.name} (${matchedCat.group}): ${matchedCat.description} Subdomains: ${subs}. Suggested skills: ${skills}. Explore matching projects and talent at /categories/${matchedCat.slug}.`;
  }

  if (/^(hi|hello|hey|namaste|good morning|good evening|hii+)\b/.test(lower)) {
    return `Hello! I'm the Freelancer Hub Assistant (offline guidance mode). Ask me how to upload a resume, post a project, submit a proposal, manage milestones, explore our ${DEFAULT_CATEGORIES.length} domains, or use Messaging and Payments.`;
  }

  if (lower.includes('resume') || lower.includes('cv')) {
    return `To upload your resume on Freelancer Hub: log in as a Freelancer, open Profile Settings (/settings), and upload a PDF, DOC, or DOCX file (enforced freelancer-only at /api/users/upload-resume). Once uploaded, you can attach your resume directly when submitting proposals on /projects/:id.`;
  }

  if (lower.includes('upload') || lower.includes('attach') || lower.includes('file')) {
    return `File uploads on Freelancer Hub depend on your role:
• Freelancers upload resumes (PDF/DOC/DOCX) and profile photos in Profile Settings (/settings).
• Clients upload project specification attachments on the Post Project page (/post-project).
• Both roles can share files inside real-time Messages (/messages).`;
  }

  if (lower.includes('portfolio') || lower.includes('case study')) {
    return `Freelancers can showcase past work in Profile Settings (/settings) under Portfolio by adding a project title, category, description, technologies, and external link. Portfolio items appear on your public profile (/freelancers/:id).`;
  }

  if (lower.includes('profile') || lower.includes('bio') || lower.includes('headline') || lower.includes('education') || lower.includes('certification')) {
    return `Update your profile at /settings: add your profile photo, headline, biography, skills, languages, experience, hourly rate in INR (₹), education, and certifications. Freelancer profiles are publicly viewable at /freelancers/:id.`;
  }

  if (lower.includes('post') || lower.includes('create project') || lower.includes('draft') || lower.includes('hire') || (lower.includes('project') && lower.includes('client'))) {
    return `To post a project: log in as a Client and go to Post Project (/post-project). Fill in the title, main domain & subdomain, description, required skills, experience level, Fixed or Hourly INR (₹) budget, Indian location or Remote/Hybrid/On-site, deadline, and optional file attachments, then click "Save as Draft" or "Publish Project".`;
  }

  if (lower.includes('proposal') || lower.includes('apply') || lower.includes('bid') || lower.includes('cover letter') || lower.includes('shortlist')) {
    return `To submit or improve a proposal: open any project at /projects/:id and click "Apply Now". Tailor your cover letter to the project's required skills, attach your uploaded resume, and enter a realistic INR (₹) budget and delivery timeline. Track proposals at /proposals.`;
  }

  if (lower.includes('register') || lower.includes('join') || lower.includes('sign up') || lower.includes('google') || lower.includes('oauth')) {
    return `To create an account: click "Join Free" (/get-started), choose "I AM A FREELANCER" or "I AM A CLIENT", and register with Full Name, Email, Password, and Confirm Password—or click "Continue with Google" (your selected role is preserved for new accounts).`;
  }

  if (lower.includes('login') || lower.includes('log in') || lower.includes('sign in') || lower.includes('password') || lower.includes('forgot') || lower.includes('reset')) {
    return `Existing users can sign in at /login using Email + Password or "Continue with Google" (your stored role is preserved automatically). If you forgot your password, click "Forgot password?" on /login to generate a 30-minute single-use reset token.`;
  }

  if (lower.includes('categor') || lower.includes('domain') || lower.includes('subdomain')) {
    const sample = DEFAULT_CATEGORIES.slice(0, 10).map((c) => c.name).join(', ');
    return `Freelancer Hub covers ${DEFAULT_CATEGORIES.length} domains (with 5 subdomains each), including ${sample}, plus AI/ML, Cybersecurity, Cloud, DevOps, Fashion Design, Interior Design, Finance & Accounting, Video Editing, and Legal. Browse them on the Homepage or /projects.`;
  }

  if (lower.includes('service') || lower.includes('package') || lower.includes('gig') || lower.includes('tier')) {
    return `Freelancers can publish 3-tier fixed-scope service packages (Basic, Standard, Premium) priced in INR (₹) with delivery days and revisions under /settings. Clients browse and filter them at /services.`;
  }

  if (lower.includes('milestone') || lower.includes('deliverable') || lower.includes('revision') || lower.includes('contract') || lower.includes('approve')) {
    return `Milestone Workflow: After a Client accepts a proposal and confirms the contract on /projects/:id, the Freelancer submits milestone deliverables, and the Client can either Approve or Request Revisions. Once completed, the Client can submit a verified review.`;
  }

  if (lower.includes('paytm') || lower.includes('payment') || lower.includes('fee') || lower.includes('invoice') || lower.includes('inr') || lower.includes('rupee') || lower.includes('escrow')) {
    return `Payments & Fees: All budgets on Freelancer Hub are in INR (₹) with a 10% platform fee (90% net freelancer share) and invoice views on /payments. Paytm Business / UPI is shown on /payments as Pending Integration (Demonstration Mode)—no real payment credentials are collected or settled.`;
  }

  if (lower.includes('message') || lower.includes('chat') || lower.includes('inbox') || lower.includes('socket') || lower.includes('notification')) {
    return `Messaging & Notifications: Use /messages for real-time Socket.IO chat with file attachments and read receipts between project participants, and check the Navbar bell icon for persistent proposal, hiring, and milestone alerts.`;
  }

  if (lower.includes('dashboard') || lower.includes('workspace')) {
    return `Workspaces: Clients use /dashboard/client (My Projects, Drafts, Active, Completed, Proposals, Shortlisted, Hired & Contracts). Freelancers use /dashboard/freelancer (Profile Completion, Explore Projects, My Proposals, Active & Deliverables, Resume & Portfolio). Admins use /admin.`;
  }

  if (lower.includes('project')) {
    return `Browse open INR (₹) projects at /projects using keyword, domain, subdomain, Indian location, Remote/Hybrid/On-site/Online, budget, experience, and sorting filters. Manage your active or posted projects at /my-projects.`;
  }

  return `I'm currently in offline guidance mode for Freelancer Hub (viewing ${pageContext || '/'} as ${userRole}). Try asking specifically about: uploading a resume, posting a project, submitting a proposal, 3-tier services, milestones, messaging, Paytm demo payments, or any of our ${DEFAULT_CATEGORIES.length} domains.`;
}

async function chatWithMarketplaceAssistant({
  message,
  history = [],
  userRole = 'guest',
  userName = '',
  pageContext = '',
}) {
  const client = getGroqClient();
  const stats = await getLiveMarketplaceStats();
  const categorySummary = DEFAULT_CATEGORIES.map(
    (c) => `${c.name} (${(c.subdomains || []).map((s) => s.name).join(', ')})`
  ).join(' | ');

  if (client && config.nodeEnv !== 'test') {
    try {
      const systemPrompt = [
        'You are the expert, natural, conversational AI assistant for Freelancer Hub — India\'s Multi-Category Freelance Marketplace (MERN Stack: MongoDB Atlas, Express, React + Vite, Socket.IO).',
        `Active user role: ${userRole}${userName ? ` (${userName})` : ''}.`,
        pageContext ? `Current page path: ${pageContext}.` : '',
        stats.openProjects !== null
          ? `Live MongoDB counts: ${stats.openProjects} open projects, ${stats.totalProjects} public projects, ${stats.freelancers} freelancers, ${stats.publishedServices} published services, ${stats.categories} domains.`
          : '',
        'COMPLETE APPLICATION KNOWLEDGE BASE:',
        '- Public Pages: / (Landing Page with hero search, 37 domains, featured services/freelancers/projects), /projects (Explore Projects with keyword, domain, subdomain, INR budget, Indian location, Remote/Hybrid/On-site/Online, experience, fixed/hourly, sort, pagination), /projects/:id (Project Details & Apply), /services & /services/:id (3-tier Basic/Standard/Premium INR packages), /freelancers & /freelancers/:id (Talent Directory & Public Profile), /categories/:slug (Domain & Subdomain Hub).',
        '- Auth & Onboarding: "Join Free" (/get-started) -> Role Selection ("I AM A FREELANCER" / "I AM A CLIENT") -> Registration (/register?role=...) with Full Name, Email, Password, Confirm Password, or "Continue with Google" (preserves selected role for new accounts, preserves existing role for returning users). Existing users use "Log In" (/login) or "Forgot password?" (30-min single-use reset token).',
        '- Protected Workspaces: /dashboard/client (Overview, My Projects [All/Drafts/Active/Completed], Proposals, Shortlisted, Hired & Contracts, Notifications), /dashboard/freelancer (Profile Completion, Overview, Explore, My Proposals, Active & Deliverables, Completed, Profile/Resume/Portfolio, Notifications), /post-project (Client project creation/edit/draft + file attachments), /proposals (Proposal manager), /my-projects, /messages (real-time Socket.IO inbox), /payments (INR invoice ledger + Paytm Business/UPI Pending Integration Demo), /settings (Profile, Resume PDF/DOC/DOCX upload, Portfolio, Education, Certifications, 3-tier Services), /admin (Admin console).',
        '- Strict Backend RBAC: Clients post/edit/delete projects, upload project attachments (/api/projects/upload-attachment), shortlist/hire, approve milestones, submit reviews. Freelancers upload resumes (/api/users/upload-resume), submit proposals, submit milestone deliverables, publish services. Unauthorized role requests return 403 Forbidden.',
        '- Financials & India Focus: All budgets in INR (₹) with Indian numbering. 10% platform fee / 90% net freelancer share. Paytm Business / UPI is displayed on /payments strictly as Pending Integration / Demonstration Mode (no real card/UPI collection or live settlement).',
        `ALL ${DEFAULT_CATEGORIES.length} DOMAINS & SUBDOMAINS: ${categorySummary}`,
        'STRICT GROUNDING RULES:',
        '- Never invent fake users, fake projects, fake prices, or fake completed transactions.',
        '- Be helpful, clear, and natural, referencing exact Freelancer Hub routes, roles, and workflows.',
      ]
        .filter(Boolean)
        .join('\n');

      const formattedHistory = (Array.isArray(history) ? history : [])
        .slice(-10)
        .filter((m) => m && m.content && (m.role === 'user' || m.role === 'assistant'))
        .map((m) => ({
          role: m.role,
          content: String(m.content).slice(0, 2000),
        }));

      const completion = await client.chat.completions.create({
        model: config.groqModel,
        temperature: 0.5,
        max_tokens: 700,
        messages: [
          { role: 'system', content: systemPrompt },
          ...formattedHistory,
          { role: 'user', content: String(message).slice(0, 2000) },
        ],
      });

      const reply = completion.choices?.[0]?.message?.content?.trim();
      if (reply) {
        return { reply, provider: 'groq' };
      }
    } catch (err) {
      console.warn('[Groq] Chat fallback:', formatGroqError(err));
    }
  }

  return {
    reply: buildContextualFallbackReply({ message, userRole, pageContext, stats }),
    provider: 'assistant-fallback',
  };
}

module.exports = {
  chatWithMarketplaceAssistant,
  generateProjectDraft,
  improveProposalDraft,
};
