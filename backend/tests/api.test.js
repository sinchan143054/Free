const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

const app = require('../app');
const config = require('../config/env');
const User = require('../models/User');
const Project = require('../models/Project');
const Proposal = require('../models/Proposal');
const Notification = require('../models/Notification');
const { ensureDefaultCategories } = require('../controllers/categoryController');
const {
  verifyPaymentSignature,
  verifyWebhookSignature,
} = require('../services/razorpayService');
const crypto = require('crypto');

let mongoServer;
let clientToken = '';
let clientId = '';
let freelancerToken = '';
let freelancerId = '';
let freelancer2Token = '';
let adminToken = '';
let projectId = '';
let proposalId = '';
let proposal2Id = '';
let serviceId = '';
let conversationId = '';

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await ensureDefaultCategories();
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('Next-Gen Freelancer Marketplace End-to-End Backend Suite', () => {
  it('Stage 1: Categories catalog returns 30+ multi-domain categories & protected slug route enforces auth', async () => {
    const publicCats = await request(app).get('/api/categories');
    assert.equal(publicCats.status, 200);
    assert.ok(publicCats.body.categories.length >= 30);
    assert.ok(publicCats.body.categories.some((c) => c.name === 'Data Analytics'));
    assert.ok(publicCats.body.categories.some((c) => c.name === 'Accounting and Bookkeeping'));

    // Protected category slug endpoint must reject unauthenticated callers
    const unauthCat = await request(app).get('/api/categories/data-analytics');
    assert.equal(unauthCat.status, 401);
  });

  it('Stage 2: Client registers, logs in, recovers password, updates profile, and posts/edits/deletes projects', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Elena Vance',
      email: 'elena@techcorp.io',
      password: 'Password123!',
      role: 'client',
      companyName: 'TechCorp Studio',
      termsAccepted: true,
    });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.body.user.role, 'client');
    assert.equal(regRes.body.user.passwordHash, undefined);

    // Public registration cannot create admin role
    const adminReg = await request(app).post('/api/auth/register').send({
      name: 'Fake Admin',
      email: 'fake@admin.io',
      password: 'Password123!',
      role: 'admin',
    });
    assert.equal(adminReg.status, 400);

    // Invalid password check
    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'elena@techcorp.io',
      password: 'WrongPassword!',
    });
    assert.equal(badLogin.status, 401);

    // Password recovery flow
    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'elena@techcorp.io' });
    assert.equal(forgotRes.status, 200);
    if (forgotRes.body.devResetToken) {
      const resetRes = await request(app).post('/api/auth/reset-password').send({
        token: forgotRes.body.devResetToken,
        newPassword: 'ResetPassword123!',
      });
      assert.equal(resetRes.status, 200);

      // Single-use token check: replaying the same token must fail
      const replayReset = await request(app).post('/api/auth/reset-password').send({
        token: forgotRes.body.devResetToken,
        newPassword: 'AnotherPassword123!',
      });
      assert.equal(replayReset.status, 400);
    }

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'elena@techcorp.io',
      password: forgotRes.body.devResetToken ? 'ResetPassword123!' : 'Password123!',
    });
    assert.equal(loginRes.status, 200);
    clientToken = loginRes.body.token;
    clientId = loginRes.body.user._id;

    // Authenticated category slug works
    const authCat = await request(app)
      .get('/api/categories/data-analytics')
      .set('Authorization', `Bearer ${clientToken}`);
    assert.equal(authCat.status, 200);
    assert.equal(authCat.body.category.name, 'Data Analytics');

    // Client completes profile
    const clientProfRes = await request(app)
      .put('/api/users/profile')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        title: 'CTO',
        bio: 'Building enterprise analytics products.',
        location: 'Austin, TX',
      });
    assert.equal(clientProfRes.status, 200);
    assert.equal(clientProfRes.body.profileCompletion, 100);

    // Expired JWT check
    const expiredToken = jwt.sign(
      { id: clientId, role: 'client' },
      config.jwtSecret,
      { expiresIn: -10 }
    );
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    assert.equal(expiredRes.status, 401);

    // Create draft -> edit -> delete
    const draftRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        title: 'Temporary Project Draft',
        description: 'Temporary project description with enough characters for validation.',
        category: 'Graphic Design',
        requiredSkills: ['Photoshop'],
        budget: 500,
        duration: '1 week',
        deadline: new Date(Date.now() + 10 * 86400000).toISOString(),
        status: 'Draft',
      });
    assert.equal(draftRes.status, 201);
    assert.equal(draftRes.body.project.status, 'Draft');

    const delRes = await request(app)
      .delete(`/api/projects/${draftRes.body.project._id}`)
      .set('Authorization', `Bearer ${clientToken}`);
    assert.equal(delRes.status, 200);

    // Create main multi-milestone project
    const projRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        title: 'Build Real-Time Data Analytics Portal',
        description:
          'Develop an executive analytics dashboard using React, Node.js, SQL, and Power BI integration.',
        category: 'Data Analytics',
        requiredSkills: ['React', 'SQL', 'Power BI'],
        budget: 2500,
        paymentModel: 'fixed',
        experienceLevel: 'expert',
        duration: '3 weeks',
        deadline: new Date(Date.now() + 25 * 86400000).toISOString(),
        milestones: [
          { title: 'Data Model & SQL Pipeline', description: 'Schema + queries', amount: 1000 },
          { title: 'Dashboard UI & Handover', description: 'Frontend + QA', amount: 1500 },
        ],
      });
    assert.equal(projRes.status, 201);
    assert.equal(projRes.body.project.status, 'Open');
    assert.equal(projRes.body.project.milestones.length, 2);
    projectId = projRes.body.project._id;
  });

  it('Stage 3: Freelancer registers, builds full profile + portfolio + 3-tier service package, and saves project', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Dev Arjun',
      email: 'arjun@dev.io',
      password: 'Password123!',
      role: 'freelancer',
    });
    assert.equal(regRes.status, 201);
    freelancerToken = regRes.body.token;
    freelancerId = regRes.body.user._id;

    // RBAC checks
    const forbiddenPost = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        title: 'Unauthorized Project',
        description: 'Freelancer should not be allowed to create client projects.',
        category: 'Web Development',
        requiredSkills: ['React'],
        budget: 500,
        duration: '1 week',
        deadline: new Date(Date.now() + 10 * 86400000).toISOString(),
      });
    assert.equal(forbiddenPost.status, 403);

    const profileRes = await request(app)
      .put('/api/users/profile')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        title: 'Senior Data Analytics & BI Engineer',
        primaryCategory: 'Data Analytics',
        bio: 'Specialized in SQL, Power BI, and React analytics platforms.',
        skills: ['React', 'SQL', 'Power BI', 'Python'],
        languages: ['English', 'Hindi'],
        experience: '5 years BI & analytics delivery',
        experienceLevel: 'expert',
        availability: 'available',
        hourlyRate: 55,
        location: 'Mumbai, India',
        education: [{ degree: 'MCA', institution: 'Mumbai University', year: '2021' }],
        professionalLinks: { github: 'https://github.com/arjun-bi' },
      });
    assert.equal(profileRes.status, 200);
    assert.equal(profileRes.body.profileCompletion, 100);

    // Add & edit portfolio
    const portRes = await request(app)
      .post('/api/portfolios')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        title: 'Executive BI Suite',
        category: 'Data Analytics',
        description: 'Automated cohort and revenue dashboard.',
        projectLink: 'https://github.com/example/bi-suite',
        technologies: ['SQL', 'Power BI', 'React'],
      });
    assert.equal(portRes.status, 201);

    const editPort = await request(app)
      .put(`/api/portfolios/${portRes.body.portfolio._id}`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ title: 'Executive BI Suite v2' });
    assert.equal(editPort.status, 200);
    assert.equal(editPort.body.portfolio.title, 'Executive BI Suite v2');

    // Publish a 3-tier service listing
    const svcRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        title: 'I will build an executive SQL & Power BI Analytics Dashboard',
        description: 'Clean data model, DAX measures, and responsive visual reporting.',
        category: 'Data Analytics',
        skills: ['SQL', 'Power BI', 'React'],
        packages: {
          basic: { title: 'Starter', price: 300, deliveryDays: 4, revisions: 2, inclusions: ['1 Page'] },
          standard: { title: 'Growth', price: 750, deliveryDays: 8, revisions: 3, inclusions: ['3 Pages'] },
          premium: { title: 'Enterprise', price: 1500, deliveryDays: 14, revisions: 5, inclusions: ['Full BI'] },
        },
      });
    assert.equal(svcRes.status, 201);
    serviceId = svcRes.body.service._id;

    // Browse & filter services
    const browseSvc = await request(app).get('/api/services?category=Data+Analytics&packageTier=premium');
    assert.equal(browseSvc.status, 200);
    assert.equal(browseSvc.body.services.length, 1);

    // Save project bookmark
    const saveRes = await request(app)
      .post(`/api/users/saved-projects/${projectId}`)
      .set('Authorization', `Bearer ${freelancerToken}`);
    assert.equal(saveRes.status, 200);
    assert.equal(saveRes.body.saved, true);

    // Register competing freelancer with mismatched category/skills & verify matching ranking
    const f2Res = await request(app).post('/api/auth/register').send({
      name: 'Freelancer B',
      email: 'f2@dev.io',
      password: 'Password123!',
      role: 'freelancer',
    });
    freelancer2Token = f2Res.body.token;
    await request(app)
      .put('/api/users/profile')
      .set('Authorization', `Bearer ${freelancer2Token}`)
      .send({
        title: 'Voiceover Artist',
        primaryCategory: 'Audio Production',
        skills: ['Audio Mixing', 'Pro Tools'],
      });

    const matchRes = await request(app)
      .get(`/api/projects/${projectId}/matches`)
      .set('Authorization', `Bearer ${clientToken}`);
    assert.equal(matchRes.status, 200);
    assert.equal(matchRes.body.matches[0].freelancer._id, freelancerId);
    assert.ok(matchRes.body.matches[0].matchScore > matchRes.body.matches[1].matchScore);
    assert.ok(matchRes.body.matches[0].explanation.includes('Specializes in Data Analytics'));
  });

  it('Stage 4: Proposals, shortlisting, atomic hiring, messaging, and milestone lifecycle', async () => {
    const propRes = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        projectId,
        coverLetter: 'I specialize in SQL, Power BI, and React analytics platforms with 5 years experience.',
        proposedBudget: 2400,
        estimatedDuration: '3 weeks',
      });
    assert.equal(propRes.status, 201);
    proposalId = propRes.body.proposal._id;

    // Duplicate proposal blocked
    const dupProp = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        projectId,
        coverLetter: 'Duplicate proposal attempt should be blocked.',
        proposedBudget: 2000,
        estimatedDuration: '2 weeks',
      });
    assert.equal(dupProp.status, 409);

    // Competing proposal
    const prop2Res = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${freelancer2Token}`)
      .send({
        projectId,
        coverLetter: 'Submitting a competing bid for testing rejection workflow.',
        proposedBudget: 2100,
        estimatedDuration: '4 weeks',
      });
    assert.equal(prop2Res.status, 201);
    proposal2Id = prop2Res.body.proposal._id;

    // Client shortlists proposal 1
    const shortRes = await request(app)
      .put(`/api/proposals/${proposalId}/shortlist`)
      .set('Authorization', `Bearer ${clientToken}`);
    assert.equal(shortRes.status, 200);
    assert.equal(shortRes.body.isShortlisted, true);

    // Client starts conversation & sends real message; unauthorized user is blocked
    const convRes = await request(app)
      .post('/api/messages/conversations')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ recipientId: freelancerId, projectId });
    assert.equal(convRes.status, 200);
    conversationId = convRes.body.conversation._id;

    const msgRes = await request(app)
      .post(`/api/messages/conversations/${conversationId}`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ text: 'Hi Arjun, can you walk me through your milestone plan?' });
    assert.equal(msgRes.status, 201);

    const unauthorizedMsg = await request(app)
      .get(`/api/messages/conversations/${conversationId}`)
      .set('Authorization', `Bearer ${freelancer2Token}`);
    assert.equal(unauthorizedMsg.status, 403);

    // Client accepts proposal 1 -> atomic assign & competing rejected
    const acceptRes = await request(app)
      .put(`/api/proposals/${proposalId}/status`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ status: 'accepted' });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.body.project.status, 'Assigned');

    const rejectedProp = await Proposal.findById(proposal2Id);
    assert.equal(rejectedProp.status, 'rejected');

    // Client confirms contract
    const confirmRes = await request(app)
      .post(`/api/projects/${projectId}/confirm-contract`)
      .set('Authorization', `Bearer ${clientToken}`);
    assert.equal(confirmRes.status, 200);
    assert.equal(confirmRes.body.project.status, 'Contract Confirmed');

    const firstMilestoneId = confirmRes.body.project.milestones[0]._id;
    const secondMilestoneId = confirmRes.body.project.milestones[1]._id;

    // Freelancer submits milestone 1 -> client requests revision -> freelancer resubmits -> client approves
    const subM1 = await request(app)
      .post(`/api/projects/${projectId}/milestones/${firstMilestoneId}/submit`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ deliverableNote: 'SQL schema uploaded', deliverableUrl: 'https://github.com/example/m1' });
    assert.equal(subM1.status, 200);
    assert.equal(subM1.body.project.status, 'Milestone Submitted');

    const revM1 = await request(app)
      .post(`/api/projects/${projectId}/milestones/${firstMilestoneId}/review`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ decision: 'revision_requested', feedback: 'Please add weekly retention query.' });
    assert.equal(revM1.status, 200);
    assert.equal(revM1.body.project.status, 'Revision Requested');

    const appM1 = await request(app)
      .post(`/api/projects/${projectId}/milestones/${firstMilestoneId}/review`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ decision: 'approved' });
    assert.equal(appM1.status, 200);
    assert.equal(appM1.body.project.progressPercent, 50);

    await request(app)
      .post(`/api/projects/${projectId}/milestones/${secondMilestoneId}/submit`)
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({ deliverableNote: 'Final UI ready' });
    const appM2 = await request(app)
      .post(`/api/projects/${projectId}/milestones/${secondMilestoneId}/review`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ decision: 'approved' });
    assert.equal(appM2.status, 200);
    assert.equal(appM2.body.project.progressPercent, 100);
    assert.equal(appM2.body.project.status, 'Submitted for Review');

    // Client completes & reviews
    const completeRes = await request(app)
      .put(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ status: 'Completed' });
    assert.equal(completeRes.status, 200);

    const reviewRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ projectId, rating: 5, comment: 'Exceptional delivery across both milestones!' });
    assert.equal(reviewRes.status, 201);

    const dupReview = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ projectId, rating: 4, comment: 'Duplicate review attempt' });
    assert.equal(dupReview.status, 409);
  });

  it('Stage 5: Provider-ready Payments, OpenAI Assistant, and Admin RBAC security', async () => {
    // Idempotent payment intent for service package
    const pay1 = await request(app)
      .post('/api/payments/intent')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ serviceId, serviceTier: 'standard', idempotencyKey: 'svc-order-1' });
    assert.equal(pay1.status, 201);
    assert.equal(pay1.body.transaction.grossAmount, 750);
    assert.equal(pay1.body.transaction.platformFeeAmount, 75);
    assert.equal(pay1.body.transaction.netFreelancerAmount, 675);
    assert.equal(pay1.body.transaction.status, 'pending_gateway');

    const payReplay = await request(app)
      .post('/api/payments/intent')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ serviceId, serviceTier: 'standard', idempotencyKey: 'svc-order-1' });
    assert.equal(payReplay.status, 200);
    assert.equal(payReplay.body.idempotentReplay, true);

    // Unverified pending_gateway transaction cannot be released for payout
    const unverifiedRelease = await request(app)
      .post(`/api/payments/${pay1.body.transaction._id}/release`)
      .set('Authorization', `Bearer ${clientToken}`);
    assert.equal(unverifiedRelease.status, 400);

    // Razorpay HMAC signature verification helpers (valid vs tampered)
    const testSecret = 'rzp_test_secret_123';
    const validSig = crypto
      .createHmac('sha256', testSecret)
      .update('order_ABC|pay_XYZ')
      .digest('hex');
    assert.equal(
      verifyPaymentSignature({
        orderId: 'order_ABC',
        paymentId: 'pay_XYZ',
        signature: validSig,
        secret: testSecret,
      }),
      true
    );
    assert.equal(
      verifyPaymentSignature({
        orderId: 'order_ABC',
        paymentId: 'pay_XYZ',
        signature: 'tampered_signature_0000000000000000000000000000000000000000000000000000',
        secret: testSecret,
      }),
      false
    );
    const webhookPayload = Buffer.from(JSON.stringify({ event: 'payment.captured' }));
    const validWebhookSig = crypto
      .createHmac('sha256', testSecret)
      .update(webhookPayload)
      .digest('hex');
    assert.equal(
      verifyWebhookSignature({
        rawBody: webhookPayload,
        signature: validWebhookSig,
        secret: testSecret,
      }),
      true
    );

    // Assistant endpoints work without Gemini
    const chatRes = await request(app)
      .post('/api/assistant/chat')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        message: 'How do service packages work?',
        history: [{ role: 'user', content: 'Hi' }],
        pageContext: '/services',
      });
    assert.equal(chatRes.status, 200);
    assert.ok(chatRes.body.reply.length > 20);

    // Non-admin blocked from /api/admin/overview
    const blockedAdmin = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${clientToken}`);
    assert.equal(blockedAdmin.status, 403);

    // Seed real admin user in DB and verify admin capabilities
    const adminUser = await User.create({
      name: 'Platform Admin',
      email: 'admin@freelancer.dev',
      passwordHash: await bcrypt.hash('Admin@123', 10),
      role: 'admin',
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@freelancer.dev',
      password: 'Admin@123',
    });
    adminToken = adminLogin.body.token;

    const overview = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(overview.status, 200);
    assert.ok(overview.body.stats.usersCount >= 4);

    // Notification records persisted & mark read / read-all work
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${freelancerToken}`);
    assert.equal(notifRes.status, 200);
    assert.ok(notifRes.body.notifications.length >= 3);
    const firstNotifId = notifRes.body.notifications[0]._id;

    const markOne = await request(app)
      .put(`/api/notifications/${firstNotifId}/read`)
      .set('Authorization', `Bearer ${freelancerToken}`);
    assert.equal(markOne.status, 200);
    assert.equal(markOne.body.notification.isRead, true);

    const markAll = await request(app)
      .put('/api/notifications/read-all')
      .set('Authorization', `Bearer ${freelancerToken}`);
    assert.equal(markAll.status, 200);

    // Invalid project state transition check (Completed cannot revert to Open)
    const invalidReopen = await request(app)
      .put(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ status: 'Open' });
    assert.equal(invalidReopen.status, 400);

    // Privacy check: public freelancer listing & public profile do not expose email
    const pubList = await request(app).get('/api/users/freelancers');
    assert.equal(pubList.status, 200);
    assert.equal(pubList.body.freelancers[0].email, undefined);

    const pubProf = await request(app).get(`/api/users/${freelancerId}`);
    assert.equal(pubProf.status, 200);
    assert.equal(pubProf.body.user.email, undefined);

    // Safety report creation + admin review
    const repRes = await request(app)
      .post('/api/admin/reports')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        targetType: 'service',
        targetId: serviceId,
        reason: 'Testing safety report moderation workflow.',
      });
    assert.equal(repRes.status, 201);

    const adminReports = await request(app)
      .get('/api/admin/reports')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminReports.status, 200);
    assert.ok(adminReports.body.reports.length >= 1);

    const modRep = await request(app)
      .put(`/api/admin/reports/${repRes.body.report._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'resolved', adminNote: 'Verified and resolved.' });
    assert.equal(modRep.status, 200);
    assert.equal(modRep.body.report.status, 'resolved');
  });

  it('Stage 6: India-focused projects, subdomains, admin domain management, and resume uploads', async () => {
    // 1. Categories include 35+ domains with subdomains & Indian locations metadata
    const catRes = await request(app).get('/api/categories');
    assert.equal(catRes.status, 200);
    assert.ok(catRes.body.categories.length >= 35);
    assert.ok(Array.isArray(catRes.body.indianLocations));
    const webDev = catRes.body.categories.find((c) => c.name === 'Web Development');
    assert.ok(webDev.subdomains.length >= 3);

    // 2. Admin can create & update subdomains on a category
    const createCat = await request(app)
      .post('/api/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Robotics & Automation',
        group: 'Technology & Engineering',
        description: 'Industrial automation and ROS systems.',
        subdomains: ['ROS2', 'PLC Programming'],
        suggestedSkills: ['ROS2', 'C++', 'Python'],
      });
    assert.equal(createCat.status, 201);
    assert.equal(createCat.body.category.subdomains.length, 2);

    const updCat = await request(app)
      .put(`/api/admin/categories/${createCat.body.category._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ subdomains: 'ROS2, PLC Programming, Embedded Vision' });
    assert.equal(updCat.status, 200);
    assert.equal(updCat.body.category.subdomains.length, 3);

    // 3. Client posts an India-focused project with subdomain, Hubballi location, hybrid arrangement, INR budget
    const indiaProj = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        title: 'Boutique Interior 3D Design in Hubballi',
        description: 'Need complete SketchUp and V-Ray 3D renders for a commercial studio in Hubballi, Karnataka.',
        category: 'Interior Design',
        subdomain: 'Commercial & Office Design',
        location: 'Hubballi, Karnataka',
        workArrangement: 'hybrid',
        requiredSkills: ['SketchUp', 'V-Ray', 'AutoCAD'],
        budget: 85000,
        paymentModel: 'fixed',
        experienceLevel: 'intermediate',
        duration: '3 weeks',
        deadline: new Date(Date.now() + 20 * 86400000).toISOString(),
      });
    assert.equal(indiaProj.status, 201);
    assert.equal(indiaProj.body.project.location, 'Hubballi, Karnataka');
    assert.equal(indiaProj.body.project.workArrangement, 'hybrid');

    // 4. Filter projects by location & workArrangement
    const filtered = await request(app).get(
      '/api/projects?location=Hubballi&workArrangement=hybrid&subdomain=Commercial+%26+Office+Design'
    );
    assert.equal(filtered.status, 200);
    assert.ok(filtered.body.projects.some((p) => p._id === indiaProj.body.project._id));

    // 5. Freelancer uploads PDF resume & adds certifications
    const resumeRes = await request(app)
      .post('/api/users/upload-resume')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .attach('resume', Buffer.from('%PDF-1.4\n%Mock Resume PDF\n'), {
        filename: 'riya-sharma-cv.pdf',
        contentType: 'application/pdf',
      });
    assert.equal(resumeRes.status, 200);
    assert.ok(resumeRes.body.resume.url.startsWith('/uploads/resumes/'));

    const certRes = await request(app)
      .put('/api/users/profile')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        certifications: [{ title: 'AWS Certified Developer', issuer: 'Amazon', year: '2025' }],
      });
    assert.equal(certRes.status, 200);
    assert.equal(certRes.body.user.certifications.length, 1);

    // 6. Freelancer submits proposal with attached resume
    const propRes = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .send({
        projectId: indiaProj.body.project._id,
        coverLetter: 'I have delivered 12+ commercial interior & 3D projects across Karnataka with full BOQ.',
        proposedBudget: 80000,
        estimatedDuration: '3 weeks',
        resumeUrl: resumeRes.body.resume.url,
        resumeName: resumeRes.body.resume.originalName,
      });
    assert.equal(propRes.status, 201);
    assert.equal(propRes.body.proposal.resumeUrl, resumeRes.body.resume.url);

    // 7. Client views received proposals & sees freelancer resume + certifications
    const recRes = await request(app)
      .get(`/api/proposals/received?projectId=${indiaProj.body.project._id}`)
      .set('Authorization', `Bearer ${clientToken}`);
    assert.equal(recRes.status, 200);
    assert.equal(recRes.body.proposals[0].resumeUrl, resumeRes.body.resume.url);
    assert.equal(recRes.body.proposals[0].freelancerId.certifications.length, 1);

    // 8. Strict RBAC: Client cannot upload freelancer resume; Freelancer cannot upload project attachment; Client cannot submit proposals
    const clientResumeAttempt = await request(app)
      .post('/api/users/upload-resume')
      .set('Authorization', `Bearer ${clientToken}`)
      .attach('resume', Buffer.from('%PDF-1.4\n%Mock\n'), {
        filename: 'blocked.pdf',
        contentType: 'application/pdf',
      });
    assert.equal(clientResumeAttempt.status, 403);

    const freelancerAttachAttempt = await request(app)
      .post('/api/projects/upload-attachment')
      .set('Authorization', `Bearer ${freelancerToken}`)
      .attach('file', Buffer.from('%PDF-1.4\n%Mock\n'), {
        filename: 'blocked-spec.pdf',
        contentType: 'application/pdf',
      });
    assert.equal(freelancerAttachAttempt.status, 403);

    const clientProposalAttempt = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({
        projectId: indiaProj.body.project._id,
        coverLetter: 'Should be rejected for client role.',
        proposedBudget: 50000,
        estimatedDuration: '2 weeks',
      });
    assert.equal(clientProposalAttempt.status, 403);
  });
});
