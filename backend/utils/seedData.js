const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Project = require('../models/Project');
const Proposal = require('../models/Proposal');
const Portfolio = require('../models/Portfolio');
const Service = require('../models/Service');
const Review = require('../models/Review');
const Notification = require('../models/Notification');
const { ensureDefaultCategories } = require('../controllers/categoryController');

async function upsertDemoUser(payload) {
  let user = await User.findOne({ email: payload.email.toLowerCase() });
  if (!user) {
    user = await User.create(payload);
  }
  return user;
}

async function seedDatabase({ clearExisting = false } = {}) {
  await ensureDefaultCategories();

  if (clearExisting) {
    await Promise.all([
      Notification.deleteMany({}),
      Review.deleteMany({}),
      Portfolio.deleteMany({}),
      Service.deleteMany({}),
      Proposal.deleteMany({}),
      Project.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  const salt = await bcrypt.genSalt(10);
  const demoPasswordHash = await bcrypt.hash('Demo@123', salt);

  const client1 = await upsertDemoUser({
    name: 'Aarav Mehta',
    email: 'client@freelancer.dev',
    passwordHash: demoPasswordHash,
    role: 'client',
    companyName: 'NovaStack Technologies',
    title: 'VP of Engineering',
    bio: 'Building modern B2B products and hiring vetted engineering, data, design, and marketing talent.',
    location: 'Bengaluru, Karnataka',
    isVerified: true,
    isDemo: true,
    termsAcceptedAt: new Date(),
  });

  const client2 = await upsertDemoUser({
    name: 'Ananya Deshmukh',
    email: 'sophia@finpulse.io',
    passwordHash: demoPasswordHash,
    role: 'client',
    companyName: 'FinPulse Studio',
    title: 'Head of Brand & Growth',
    bio: 'Scaling fintech storytelling across brand design, video production, SEO, and analytics.',
    location: 'Mumbai, Maharashtra',
    isVerified: true,
    isDemo: true,
    termsAcceptedAt: new Date(),
  });

  const freelancer1 = await upsertDemoUser({
    name: 'Riya Sharma',
    email: 'freelancer@freelancer.dev',
    passwordHash: demoPasswordHash,
    role: 'freelancer',
    title: 'Senior Full-Stack MERN Engineer',
    primaryCategory: 'Web Development',
    bio: '6+ years architecting scalable React, Node.js, Express, and MongoDB Atlas applications with clean REST APIs and JWT security.',
    skills: ['React', 'Node.js', 'Express', 'MongoDB', 'JavaScript', 'REST API', 'TypeScript'],
    languages: ['English', 'Hindi'],
    experience: '6 years in SaaS product engineering & cloud deployments',
    experienceLevel: 'expert',
    hourlyRate: 1800,
    availability: 'available',
    location: 'Pune, Maharashtra',
    isVerified: true,
    isDemo: true,
    termsAcceptedAt: new Date(),
  });

  const freelancer2 = await upsertDemoUser({
    name: 'Vikramaditya Rao',
    email: 'liam@designcraft.dev',
    passwordHash: demoPasswordHash,
    role: 'freelancer',
    title: 'Lead Brand & UI/UX Designer',
    primaryCategory: 'UI/UX Design',
    bio: 'Design-minded product & brand specialist turning complex workflows into crisp Figma design systems and memorable brand identities.',
    skills: ['Figma', 'UI/UX Design', 'Brand Identity', 'Design Systems', 'Prototyping', 'CSS3'],
    languages: ['English', 'Kannada', 'Hindi'],
    experience: '5 years crafting B2B dashboards, logos, and brand systems',
    experienceLevel: 'expert',
    hourlyRate: 2200,
    availability: 'available',
    location: 'Bengaluru, Karnataka',
    isVerified: true,
    isDemo: true,
    termsAcceptedAt: new Date(),
  });

  const freelancer3 = await upsertDemoUser({
    name: 'Kabir Nair',
    email: 'kabir@datastudio.dev',
    passwordHash: demoPasswordHash,
    role: 'freelancer',
    title: 'Data Analytics & BI Consultant',
    primaryCategory: 'Data Analytics',
    bio: 'Transforming raw business telemetry into executive Power BI, Tableau, SQL, and Python analytics dashboards.',
    skills: ['SQL', 'Power BI', 'Tableau', 'Python', 'Excel', 'Looker Studio'],
    languages: ['English', 'Malayalam'],
    experience: '4 years delivering revenue & cohort BI suites',
    experienceLevel: 'intermediate',
    hourlyRate: 1600,
    availability: 'available',
    location: 'Hyderabad, Telangana',
    isVerified: true,
    isDemo: true,
    termsAcceptedAt: new Date(),
  });

  const freelancer4 = await upsertDemoUser({
    name: 'Maya Lin',
    email: 'maya@motionhouse.co',
    passwordHash: demoPasswordHash,
    role: 'freelancer',
    title: 'Video Editor, Motion Designer & Copywriter',
    primaryCategory: 'Video Editing',
    bio: 'Commercial video editing, product launch reels, technical copywriting, and SEO growth campaigns for global brands.',
    skills: ['Premiere Pro', 'After Effects', 'DaVinci Resolve', 'Copywriting', 'Technical SEO'],
    languages: ['English', 'Mandarin'],
    experience: '5 years producing B2B launch films and conversion copy',
    experienceLevel: 'expert',
    hourlyRate: 45,
    availability: 'available',
    location: 'Toronto, Canada',
    isVerified: true,
    termsAcceptedAt: new Date(),
  });

  const freelancer5 = await upsertDemoUser({
    name: 'Daniel Brooks',
    email: 'daniel@cadbuild.co',
    passwordHash: demoPasswordHash,
    role: 'freelancer',
    title: 'Architectural Visualizer & CAD Specialist',
    primaryCategory: 'CAD and 3D Modelling',
    bio: 'Precision SolidWorks assemblies, architectural BIM floor plans, and photorealistic 3D product renders.',
    skills: ['AutoCAD', 'SolidWorks', 'Revit', 'Blender', '3D Rendering'],
    languages: ['English'],
    experience: '7 years in industrial & architectural CAD drafting',
    experienceLevel: 'expert',
    hourlyRate: 62,
    availability: 'available',
    location: 'London, UK',
    isVerified: true,
    termsAcceptedAt: new Date(),
  });

  const existingPortfolios = await Portfolio.countDocuments();
  if (existingPortfolios === 0) {
    await Portfolio.insertMany([
      {
        freelancerId: freelancer1._id,
        title: 'CloudPulse Billing & Analytics Portal',
        category: 'Web Development',
        description:
          'Full-stack MERN subscription dashboard with role-based access and MongoDB aggregation reporting.',
        projectLink: 'https://github.com/example/cloudpulse-mern',
        technologies: ['React', 'Node.js', 'Express', 'MongoDB'],
      },
      {
        freelancerId: freelancer2._id,
        title: 'FinFlow Enterprise Design System',
        category: 'UI/UX Design',
        description:
          'Accessible component library and brand tokens used across 4 financial web applications.',
        projectLink: 'https://dribbble.com/example/finflow',
        technologies: ['Figma', 'Design Systems', 'Brand Identity'],
      },
      {
        freelancerId: freelancer3._id,
        title: 'Retail Cohort & Margin BI Suite',
        category: 'Data Analytics',
        description:
          'Automated SQL + Power BI executive reporting pipeline tracking retention, LTV, and SKU margins.',
        projectLink: 'https://github.com/example/retail-bi',
        technologies: ['SQL', 'Power BI', 'Python'],
      },
      {
        freelancerId: freelancer4._id,
        title: 'Fintech Product Launch Film & Landing Copy',
        category: 'Video Editing',
        description:
          '90-second launch film edited in Premiere Pro & After Effects paired with high-converting web copy.',
        projectLink: 'https://vimeo.com/example/launch',
        technologies: ['Premiere Pro', 'After Effects', 'Copywriting'],
      },
      {
        freelancerId: freelancer5._id,
        title: 'Modular Aluminum Enclosure & BIM Layout',
        category: '3D Modelling and CAD',
        description:
          'Manufacturable SolidWorks STEP files and photoreal renders ready for CNC production.',
        projectLink: 'https://behance.net/example/cad',
        technologies: ['SolidWorks', 'AutoCAD', 'Blender'],
      },
    ]);
  }

  const existingDemoServices = await Service.countDocuments({ isDemo: true });
  if (existingDemoServices === 0) {
    await Service.insertMany([
      {
        freelancerId: freelancer1._id,
        title: 'I will build a full-stack React, Node.js & MongoDB web application',
        description:
          'Production-ready web application with clean REST APIs, JWT authentication, responsive UI, and MongoDB Atlas integration.',
        category: 'Web Development',
        skills: ['React', 'Node.js', 'Express', 'MongoDB'],
        images: [
          'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=80',
        ],
        packages: {
          basic: {
            title: 'Starter MVP',
            description: 'Core landing + 3 authenticated API endpoints',
            price: 15000,
            deliveryDays: 7,
            revisions: 2,
            inclusions: ['Responsive UI', 'REST API', 'MongoDB Schema'],
          },
          standard: {
            title: 'Business Web App',
            description: 'Full role-based dashboard + CRUD + testing',
            price: 38000,
            deliveryDays: 14,
            revisions: 3,
            inclusions: ['JWT Auth', 'Admin/User Dashboards', 'API Docs'],
          },
          premium: {
            title: 'Enterprise SaaS',
            description: 'End-to-end architecture, real-time sockets & deploy setup',
            price: 75000,
            deliveryDays: 21,
            revisions: 5,
            inclusions: ['Full Architecture', 'Automated Tests', 'Deployment Blueprint'],
          },
        },
        status: 'published',
        ordersCount: 6,
        isDemo: true,
      },
      {
        freelancerId: freelancer2._id,
        title: 'I will craft a complete SaaS UI/UX design system and brand kit in Figma',
        description:
          'Modern editorial interfaces, component tokens, responsive desktop & mobile wireframes, and complete developer handoff.',
        category: 'UI/UX Design',
        skills: ['Figma', 'UI/UX Design', 'Design Systems', 'Branding'],
        images: [
          'https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?auto=format&fit=crop&w=900&q=80',
        ],
        packages: {
          basic: {
            title: '5 Key Screens',
            description: 'High-fidelity Figma screens for desktop & mobile',
            price: 12000,
            deliveryDays: 5,
            revisions: 2,
            inclusions: ['5 Screens', 'Figma Source', 'Style Guide'],
          },
          standard: {
            title: 'Full App + Brand Kit',
            description: '12 screens + logo mark + typography & color tokens',
            price: 28000,
            deliveryDays: 10,
            revisions: 4,
            inclusions: ['12 Screens', 'Interactive Prototype', 'Brand Guidelines'],
          },
          premium: {
            title: 'Enterprise Design System',
            description: '25+ screens, component library & UX audit',
            price: 55000,
            deliveryDays: 16,
            revisions: 6,
            inclusions: ['Component Library', 'UX Audit', 'Dev Handoff'],
          },
        },
        status: 'published',
        ordersCount: 9,
        isDemo: true,
      },
      {
        freelancerId: freelancer3._id,
        title: 'I will create an executive Power BI or Tableau Data Analytics dashboard',
        description:
          'Turn messy spreadsheets and SQL tables into automated KPI dashboards for revenue, marketing, and operations.',
        category: 'Data Analytics',
        skills: ['SQL', 'Power BI', 'Tableau', 'Excel'],
        images: [
          'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=80',
        ],
        packages: {
          basic: {
            title: 'Single KPI Report',
            description: 'Clean data model + 1 interactive dashboard page',
            price: 9500,
            deliveryDays: 4,
            revisions: 2,
            inclusions: ['Data Cleaning', '5 KPIs', 'PBIX/TWB File'],
          },
          standard: {
            title: 'Multi-View BI Suite',
            description: '3 linked dashboards + SQL query optimization',
            price: 24000,
            deliveryDays: 8,
            revisions: 3,
            inclusions: ['3 Dashboard Views', 'SQL Optimization', 'Walkthrough Video'],
          },
        },
        status: 'published',
        ordersCount: 5,
        isDemo: true,
      },
      {
        freelancerId: freelancer4._id,
        title: 'I will edit commercial product videos and motion graphics reels',
        description:
          'Crisp pacing, color grading, sound mixing, animated callouts, and platform-ready exports for YouTube, LinkedIn, and ads.',
        category: 'Video Editing',
        skills: ['Premiere Pro', 'After Effects', 'DaVinci Resolve'],
        images: [
          'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=900&q=80',
        ],
        packages: {
          basic: {
            title: 'Short Social Cut',
            description: 'Up to 60s reel with captions and color grade',
            price: 6000,
            deliveryDays: 3,
            revisions: 2,
            inclusions: ['Color Grade', 'Captions', '4K Export'],
          },
          standard: {
            title: 'Product Launch Film',
            description: 'Up to 3 min edit with custom motion graphics',
            price: 18500,
            deliveryDays: 6,
            revisions: 3,
            inclusions: ['Motion Graphics', 'Sound Design', 'Project File'],
          },
        },
        status: 'published',
        ordersCount: 11,
        isDemo: true,
      },
      {
        freelancerId: freelancer5._id,
        title: 'I will create precision 3D CAD models and photorealistic product renders',
        description:
          'Engineering-grade SolidWorks/STEP assemblies, 3D-printable STLs, and studio-lit product visuals.',
        category: '3D Modelling and CAD',
        skills: ['SolidWorks', 'AutoCAD', 'Blender'],
        images: [
          'https://images.unsplash.com/photo-1631541909061-71e349d1f203?auto=format&fit=crop&w=900&q=80',
        ],
        packages: {
          basic: {
            title: 'Single Part CAD',
            description: '3D model + STEP/STL manufacturing export',
            price: 8000,
            deliveryDays: 4,
            revisions: 2,
            inclusions: ['STEP + STL', '2D Drawing'],
          },
          standard: {
            title: 'Assembly + 4 Renders',
            description: 'Multi-part assembly + photoreal studio renders',
            price: 22000,
            deliveryDays: 9,
            revisions: 3,
            inclusions: ['Full Assembly', '4 Studio Renders', 'BOM'],
          },
        },
        status: 'published',
        ordersCount: 4,
        isDemo: true,
      },
    ]);
  }

  const existingDemoProjects = await Project.countDocuments({ isDemo: true });
  if (existingDemoProjects === 0) {
    const futureDate = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    const project1 = await Project.create({
      title: 'Build a SaaS Client Portal with React & Node.js',
      description:
        'We need a clean, responsive customer portal featuring JWT authentication, role-based dashboards, RESTful CRUD endpoints, and MongoDB Atlas integration.',
      category: 'Web Development',
      subdomain: 'Full Stack Development',
      location: 'Bengaluru, Karnataka',
      workArrangement: 'hybrid',
      isDemo: true,
      requiredSkills: ['React', 'Node.js', 'Express', 'MongoDB', 'REST API'],
      budget: 95000,
      paymentModel: 'fixed',
      experienceLevel: 'expert',
      duration: '3-4 weeks',
      deadline: futureDate(28),
      clientId: client1._id,
      status: 'Open',
      milestones: [
        { title: 'Architecture & Auth API', description: 'JWT + Mongoose schemas', amount: 35000 },
        { title: 'Frontend Dashboard & Handover', description: 'React UI + tests', amount: 60000 },
      ],
    });

    await Project.create({
      title: 'Executive Revenue & Retention Dashboard in Power BI',
      description:
        'Consolidate Razorpay, CRM, and PostgreSQL data into a clean executive Power BI workspace tracking MRR, churn cohorts, and city-wise performance across India.',
      category: 'Data Analytics',
      subdomain: 'Power BI Dashboards',
      location: 'Hyderabad, Telangana',
      workArrangement: 'remote',
      isDemo: true,
      requiredSkills: ['SQL', 'Power BI', 'Python', 'Data Modeling'],
      budget: 55000,
      paymentModel: 'fixed',
      experienceLevel: 'intermediate',
      duration: '2 weeks',
      deadline: futureDate(18),
      clientId: client1._id,
      status: 'Open',
    });

    await Project.create({
      title: 'Boutique Cafe Interior 3D Concept & Lighting BOQ in Hubballi',
      description:
        'Looking for an interior designer to create warm contemporary 3D renders, seating layout, lighting plan, and material BOQ for a 1,400 sq.ft specialty coffee studio.',
      category: 'Interior Design',
      subdomain: 'Commercial & Office Design',
      location: 'Hubballi, Karnataka',
      workArrangement: 'onsite',
      isDemo: true,
      requiredSkills: ['SketchUp', '3ds Max', 'V-Ray', 'Space Planning'],
      budget: 65000,
      paymentModel: 'fixed',
      experienceLevel: 'intermediate',
      duration: '3 weeks',
      deadline: futureDate(24),
      clientId: client2._id,
      status: 'Open',
    });

    await Project.create({
      title: 'Edit 60-Second D2C Product Launch Video + Instagram Reels',
      description:
        'We have raw studio footage and founder voiceover. Need crisp narrative pacing, clean UI callout animations, sound leveling, and 16:9 + 9:16 exports.',
      category: 'Video Editing',
      subdomain: 'Commercial & Ad Edits',
      location: 'Mumbai, Maharashtra',
      workArrangement: 'remote',
      isDemo: true,
      requiredSkills: ['Premiere Pro', 'After Effects', 'Color Grading'],
      budget: 28000,
      paymentModel: 'fixed',
      experienceLevel: 'intermediate',
      duration: '10 days',
      deadline: futureDate(14),
      clientId: client2._id,
      status: 'Open',
    });

    await Project.create({
      title: 'GST Reconciliation, TDS Compliance & Zoho Books Monthly Close',
      description:
        'Looking for a detail-oriented finance specialist to clean up Q1-Q3 ledger categories, reconcile GSTR-2B invoices, and build a monthly close checklist.',
      category: 'Finance and Accounting',
      subdomain: 'GST & Tax Filing',
      location: 'Delhi NCR',
      workArrangement: 'online',
      isDemo: true,
      requiredSkills: ['GST', 'Zoho Books', 'TDS', 'Financial Reporting'],
      budget: 1200,
      paymentModel: 'hourly',
      experienceLevel: 'intermediate',
      duration: '1-2 weeks',
      deadline: futureDate(16),
      clientId: client2._id,
      status: 'Open',
    });

    await Project.create({
      title: 'Festive Contemporary Ethnic Wear Tech Packs & Prints',
      description:
        'Need an experienced fashion designer to prepare 8 production-ready apparel tech packs with measurements, fabric specs, and block-print motifs.',
      category: 'Fashion Design',
      subdomain: 'Apparel Tech Packs',
      location: 'Pune, Maharashtra',
      workArrangement: 'hybrid',
      isDemo: true,
      requiredSkills: ['Tech Packs', 'Adobe Illustrator', 'Textile Design', 'CLO 3D'],
      budget: 42000,
      paymentModel: 'fixed',
      experienceLevel: 'expert',
      duration: '3 weeks',
      deadline: futureDate(25),
      clientId: client1._id,
      status: 'Open',
    });

    const completedProject1 = await Project.create({
      title: 'API Gateway & Role-Based Auth Migration',
      description:
        'Migrated legacy session auth to stateless JWT + bcryptjs with clean Express middleware and MongoDB user indexing.',
      category: 'Software Engineering',
      requiredSkills: ['Node.js', 'Express', 'MongoDB', 'JWT'],
      budget: 1600,
      duration: '2 weeks',
      deadline: futureDate(-5),
      clientId: client1._id,
      assignedFreelancerId: freelancer1._id,
      status: 'Completed',
      progressPercent: 100,
      progressNote: 'All endpoints verified and deployed with documentation.',
    });

    const completedProject2 = await Project.create({
      title: 'Interactive SaaS Onboarding Flow Redesign',
      description: 'Created a multi-step onboarding checklist and responsive design system.',
      category: 'UI/UX Design',
      requiredSkills: ['Figma', 'UI/UX Design', 'Design Systems'],
      budget: 1400,
      duration: '2 weeks',
      deadline: futureDate(-10),
      clientId: client2._id,
      assignedFreelancerId: freelancer2._id,
      status: 'Completed',
      progressPercent: 100,
      progressNote: 'Approved by product team.',
    });

    await Proposal.create({
      projectId: project1._id,
      freelancerId: freelancer3._id,
      coverLetter:
        'I have delivered multiple Node.js and MongoDB portals with clean REST APIs and automated tests. Happy to share architecture milestones on day one.',
      proposedBudget: 2300,
      estimatedDuration: '3 weeks',
      status: 'pending',
    });

    const existingReviews = await Review.countDocuments();
    if (existingReviews === 0) {
      await Review.insertMany([
        {
          projectId: completedProject1._id,
          clientId: client1._id,
          freelancerId: freelancer1._id,
          rating: 5,
          comment:
            'Riya delivered rock-solid Express APIs and clean MongoDB schemas ahead of schedule. Excellent communication throughout.',
        },
        {
          projectId: completedProject2._id,
          clientId: client2._id,
          freelancerId: freelancer2._id,
          rating: 5,
          comment:
            'Liam elevated our entire onboarding experience with crisp responsive components and thoughtful UX.',
        },
      ]);
    }

    const existingNotifs = await Notification.countDocuments();
    if (existingNotifs === 0) {
      await Notification.insertMany([
        {
          recipientId: client1._id,
          title: 'New Proposal Received',
          message: `Kabir Nair submitted a $2,300 proposal for "${project1.title}".`,
          type: 'proposal_received',
          relatedProjectId: project1._id,
          link: `/proposals?projectId=${project1._id}`,
        },
        {
          recipientId: freelancer1._id,
          title: 'New Client Review Received',
          message: 'Aarav Mehta left a 5-star review on "API Gateway & Role-Based Auth Migration".',
          type: 'review_received',
          relatedProjectId: completedProject1._id,
          link: `/freelancers/${freelancer1._id}`,
        },
      ]);
    }
  }

  console.log('[SEED] Multi-category marketplace catalog ensured without overwriting existing records.');
}

async function seedDatabaseIfEmpty() {
  const [projectCount, serviceCount] = await Promise.all([
    Project.countDocuments(),
    Service.countDocuments(),
  ]);
  if (projectCount === 0 && serviceCount === 0) {
    await seedDatabase({ clearExisting: false });
  }
}

module.exports = { seedDatabase, seedDatabaseIfEmpty };
