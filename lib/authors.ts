// The people behind LearnerKits articles. Titles and bios say only what each person has told us about
// their own background; the editorial policy still applies to every article.
export const authors = [
  {
    slug: "shafaq-sheikh", name: "Shafaq Sheikh", role: "Chemistry Expert", initials: "SS",
    credential: "Master’s degree in Chemical Engineering",
    expertise: ["Chemistry", "Chemical engineering", "Molecules and bonding"],
    bio: "Shafaq Sheikh is LearnerKits’ chemistry expert and holds a master’s degree in chemical engineering. She reviews and writes about molecular structure, bonding and the Molecule Kit, checking that the chemistry in each lab and article is accurate and clearly explained.",
  },
  {
    slug: "abbas-haider", name: "Abbas Haider", role: "EdTech Expert and Researcher", initials: "AH",
    credential: "10+ years of experience in educational technology",
    expertise: ["Educational technology", "EdTech research", "Learning with simulations"],
    bio: "Abbas Haider is an edtech expert and researcher with more than ten years of experience in educational technology. He writes about how simulations, AI tools and digital study methods help students learn, and about using them well in the classroom.",
  },
  {
    slug: "ali-faraz", name: "Ali Faraz", role: "UI/UX Expert and Business Growth", initials: "AF",
    credential: "UI/UX design and business growth",
    expertise: ["UI/UX design", "Product experience", "Business growth"],
    bio: "Ali Faraz is a UI/UX expert who also works on business growth at LearnerKits. He writes about how interactive labs are designed so learners can use them without instructions, and how that design shapes what people learn.",
  },
  {
    slug: "lisa-alex", name: "Lisa Alex", role: "Content Writer", initials: "LA",
    credential: "Content writer",
    expertise: ["Science writing", "Study skills", "Explainers"],
    bio: "Lisa Alex is a content writer at LearnerKits. She turns study methods, science concepts and practical classroom ideas into clear, step-by-step guides for students and teachers.",
  },
  {
    slug: "emma-s", name: "Emma S.", role: "STEM Expert", initials: "ES",
    credential: "STEM expertise",
    expertise: ["STEM education", "Physics and earth science", "Science concepts"],
    bio: "Emma S. is a STEM expert at LearnerKits. She writes about physics, climate and earth-science concepts and about the experiments and models that make them easier to understand.",
  },
] as const;

export type AuthorSlug = (typeof authors)[number]["slug"];
export type Author = (typeof authors)[number];
export const getAuthor = (slug: string): Author | undefined => authors.find((a) => a.slug === slug);
