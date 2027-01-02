import type {
  Course,
  CourseCategory,
  CourseTrack,
  CurriculumDept,
} from '../types/course';
import { SBC_FC_ENTRIES } from './sbcFc';

/**
 * Base college course catalog with verified credits, categories & requisites
 * sourced from four official department curriculum sheets:
 *   1. CSE curriculum HTML
 *   2. CSE(CS) curriculum sheet (Cyber Security)
 *   3. AIDS curriculum sheet (Artificial Intelligence & Data Science)
 *   4. AIML curriculum sheet (Artificial Intelligence & Machine Learning)
 * Only courses present in the official 204-course SBC/FC list are exposed in COURSES.
 */
const BASE_COURSES: Course[] = [
  { code: '19EN108', name: 'Fundamentals of Professional Communication', category: 'OPEN ELECTIVE', credits: 1, req: '-' },
  { code: 'ECA-M', name: 'Mentor Meet', category: 'OTHERS', credits: 0, req: '-' },
  { code: '22HS102', name: 'தமிழரும் தொழில்நுட்பமும்/ Tamils and Technology', category: 'HUMANITIES AND SCIENCES', credits: 1, req: '-' },
  { code: '22HS101', name: 'தமிழர் மரபு/ Heritage of Tamils', category: 'HUMANITIES AND SCIENCES', credits: 1, req: '-' },
  { code: '19TD611', name: 'Japanese Language Proficiency Test N4', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19TD610', name: 'Japanese Language Proficiency Test N5', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19TD609', name: 'Abroad Studies Entry Preparation', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19TD608', name: 'Prompt Engineering', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19TD607', name: 'Art of Film Making', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19TD606', name: 'German Language A2', category: 'OPEN ELECTIVE', credits: 3, req: 'h: 19TD605, SH5605' },
  { code: '19TD605', name: 'German Language A1', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19TD604', name: 'Japanese Language N4', category: 'OPEN ELECTIVE', credits: 3, req: 'h: 19TD603, SH5603' },
  { code: '19TD603', name: 'Japanese Language N5', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19TD602', name: 'French Language A2', category: 'OPEN ELECTIVE', credits: 3, req: 'h: 19TD601, SH5601' },
  { code: '19TD601', name: 'French Language A1', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19PH814', name: 'Physics for Quantum Computing', category: 'BASIC SCIENCES', credits: 3, req: '-' },
  { code: '19PH604', name: 'Physics of AI Computing Systems', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19PH603', name: 'Energy and Environmental Physics', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19PH602', name: 'NanoPhotonics: Physics, Fabrication and Technologies', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19PH601', name: 'Instrumentation and Applied Physics in Engineering', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19MS156', name: 'Human Resource Management and Team Building', category: 'HUMANITIES AND SCIENCES', credits: 3, req: '-' },
  { code: '19MS155', name: 'Stock Market and Company Operations', category: 'HUMANITIES AND SCIENCES', credits: 3, req: '-' },
  { code: '19MS154', name: 'Basic Financial Accounting', category: 'HUMANITIES AND SCIENCES', credits: 3, req: '-' },
  { code: '19ME610', name: 'Understanding Incubation and Entrepreneurship', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19ME563', name: 'Automotive Engineering', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19ME533', name: '3D Printing Processes', category: 'OPEN ELECTIVE', credits: 4, req: '-' },
  { code: '19ME531', name: 'Intellectual Property Rights', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19ME529', name: 'Process Planning and Cost Estimation', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19MC812', name: 'Internship', category: 'MANDATORY COURSES', credits: 2, req: '-' },
  { code: '19MC811', name: 'Entrepreneurship', category: 'MANDATORY COURSES', credits: 2, req: '-' },
  { code: '19MC810', name: 'Constitutionalism and Artificial Intelligence Policies in India', category: 'MANDATORY COURSES', credits: 1, req: '-' },
  { code: '19MC809', name: 'Youth Red Cross', category: 'MANDATORY COURSES', credits: 0, req: '-' },
  { code: '19MC808', name: 'National Sports Organization', category: 'MANDATORY COURSES', credits: 0, req: '-' },
  { code: '19MC807', name: 'National Service Scheme', category: 'MANDATORY COURSES', credits: 0, req: '-' },
  { code: '19MA602', name: 'Statistics for Engineers', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19MA601', name: 'Resource Management Techniques', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19MA222', name: 'Probability and Queueing Models', category: 'BASIC SCIENCES', credits: 4, req: '-' },
  { code: '19MA221', name: 'Linear Algebra Laboratory', category: 'PROFESSIONAL ELECTIVE', credits: 2, req: '-' },
  { code: '19MA220', name: 'Mathematics for Artificial Intelligence', category: 'PROFESSIONAL ELECTIVE', credits: 4, req: '-' },
  { code: '19MA212', name: 'Algebra and Number Theory', category: 'BASIC SCIENCES', credits: 4, req: 'h: SH2201, 19MA201' },
  { code: '19MA211', name: 'Statistics and Numerical Methods', category: 'PROFESSIONAL ELECTIVE', credits: 4, req: '-' },
  { code: '19MA206', name: 'Logic and Combinatorics', category: 'BASIC SCIENCES', credits: 4, req: 'h: SH2201, 19MA201' },
  { code: '19MA201', name: 'Calculus and Matrix Algebra', category: 'BASIC SCIENCES', credits: 4, req: '-' },
  { code: '19IT603', name: 'Ethical Hacking', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19IT602', name: 'Social Networks', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19IT516', name: 'Business Intelligence and Analytics', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19IT515', name: 'Software Agents', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19IT514', name: 'Real Time Operating Systems', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19IT513', name: 'Free Open Source Software', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19IT512', name: 'E-Commerce', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19IT511', name: 'DHTML and XML', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19IT510', name: 'Ethical Hacking', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19IT509', name: 'Advanced Algorithms', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19IT508', name: 'TCP/IP Design and Implementation', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19IT506', name: 'E-Learning Techniques', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19IT505', name: 'Software Design Patterns', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19IT504', name: 'Information Storage Management', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19IT503', name: 'User Interface Design', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19IT502', name: 'Enterprise Resource Planning', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19IT501', name: 'Information Theory and Coding Techniques', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19IT408', name: 'Distributed Computing', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19IT406', name: 'Grid and Cloud Computing', category: 'PROFESSIONAL ELECTIVE', credits: 4, req: '-' },
  { code: '19IT405', name: 'Data Structures using Python', category: 'PROFESSIONAL ELECTIVE', credits: 4, req: '-' },
  { code: '19IT402', name: 'Game Development Technologies', category: 'PROFESSIONAL ELECTIVE', credits: 4, req: '-' },
  { code: '19IT401', name: 'Information Technology Essentials', category: 'PROFESSIONAL ELECTIVE', credits: 4, req: '-' },
  { code: '19HS801', name: 'Human Values and Professional Ethics', category: 'HUMANITIES AND SCIENCES', credits: 2, req: '-' },
  { code: '19HS602', name: 'Community Engagement and Social Responsibility', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19GE629', name: 'Innovation and Venture Development', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19GE628', name: 'Industrial Product Development and Prototyping', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19GE627', name: 'German Language A1 Advanced', category: 'HUMANITIES AND SCIENCES', credits: 2, req: 'h: 19GE626, SH5626' },
  { code: '19GE626', name: 'German Language A1 Basic', category: 'HUMANITIES AND SCIENCES', credits: 2, req: '-' },
  { code: '19GE625', name: 'Japanese Language N5 Advanced', category: 'HUMANITIES AND SCIENCES', credits: 2, req: 'h: 19GE624, SH5624' },
  { code: '19GE624', name: 'Japanese Language N5 Basic', category: 'HUMANITIES AND SCIENCES', credits: 2, req: '-' },
  { code: '19EY802', name: 'Start Up', category: 'EMPLOYABILITY ENHANCEMENT COURSES', credits: 8, req: '-' },
  { code: '19EY713', name: 'Placement Readiness Assessment', category: 'EMPLOYABILITY ENHANCEMENT COURSES', credits: 1, req: 'h: 19EY711, SH6711' },
  { code: '19EY712', name: 'Employment Enrichment Skills', category: 'EMPLOYABILITY ENHANCEMENT COURSES', credits: 1, req: 'h: 19EY709, SH6709' },
  { code: '19EY711', name: 'Quantitative Ability II', category: 'EMPLOYABILITY ENHANCEMENT COURSES', credits: 1, req: 'h: 19EY710, SH6710' },
  { code: '19EY710', name: 'Quantitative Ability I', category: 'EMPLOYABILITY ENHANCEMENT COURSES', credits: 1, req: '-' },
  { code: '19EY709', name: 'Reasoning Ability', category: 'EMPLOYABILITY ENHANCEMENT COURSES', credits: 1, req: '-' },
  { code: '19EY708', name: 'Career Development Skills', category: 'EMPLOYABILITY ENHANCEMENT COURSES', credits: 1, req: '-' },
  { code: '19EY707', name: 'Paper Publication', category: 'EMPLOYABILITY ENHANCEMENT COURSES', credits: 1, req: '-' },
  { code: '19EN624', name: 'Theatre Art', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19EN623', name: 'Dream, Draw and Create', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19EN622', name: 'Spanish Advanced', category: 'OPEN ELECTIVE', credits: 2, req: 'h: 19EN621, SH5619' },
  { code: '19EN621', name: 'Spanish Basic', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19EN620', name: 'Mandarin', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19EN619', name: 'Inventions and Discoveries', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19EN618', name: 'Indian Astronomy and Mathematics', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19EN616', name: 'Yoga and Meditation', category: 'OPEN ELECTIVE', credits: 1, req: '-' },
  { code: '19EN609', name: 'Gender Sensitization', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19EN607', name: 'Heritage Studies', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19EN606', name: 'Psychology for Professionals', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19EN605', name: 'Modern Trends in Physical Education and Sports Sciences', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19EN604', name: 'Design Thinking', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19EN603', name: 'Introduction to Design', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19EN105', name: 'Public Speaking', category: 'HUMANITIES AND SCIENCES', credits: 3, req: '-' },
  { code: '19EN104', name: 'Technical Writing', category: 'HUMANITIES AND SCIENCES', credits: 3, req: '-' },
  { code: '19EN101', name: 'Communicative English', category: 'HUMANITIES AND SCIENCES', credits: 4, req: '-' },
  { code: '19EE404', name: 'Digital Electronics', category: 'ENGINEERING SCIENCES', credits: 4, req: '-' },
  { code: '19EE309', name: 'Programming Microcontrollers', category: 'ENGINEERING SCIENCES', credits: 3, req: '-' },
  { code: '19EE305', name: 'Basic Electrical, Electronics and Measurement Engineering', category: 'ENGINEERING SCIENCES', credits: 3, req: '-' },
  { code: '19CS703', name: 'Project Work Phase II', category: 'EMPLOYABILITY ENHANCEMENT COURSES', credits: 6, req: 'h: 19CS702, CS1702' },
  { code: '19CS702', name: 'Project Work Phase I', category: 'EMPLOYABILITY ENHANCEMENT COURSES', credits: 2, req: '-' },
  { code: '19CS701', name: 'Mini Project', category: 'EMPLOYABILITY ENHANCEMENT COURSES', credits: 2, req: '-' },
  { code: '19CS567', name: 'Cloud Native App Development', category: 'PROFESSIONAL CORE', credits: 3, req: '-' },
  { code: '19CS415', name: 'Cryptography', category: 'PROFESSIONAL CORE', credits: 3, req: '-' },
  { code: '19CS409', name: 'Compiler Design', category: 'PROFESSIONAL CORE', credits: 4, req: '-' },
  { code: '19CS408', name: 'Software Engineering', category: 'PROFESSIONAL CORE', credits: 4, req: '-' },
  { code: '19CS407', name: 'Theory of Computation', category: 'PROFESSIONAL CORE', credits: 3, req: 'h: SH2206, 19MA206' },
  { code: '19CS406', name: 'Computer Networks', category: 'PROFESSIONAL CORE', credits: 4, req: '-' },
  { code: '19CS405', name: 'Operating System', category: 'PROFESSIONAL CORE', credits: 4, req: '-' },
  { code: '19CS404', name: 'Database Management System and its Applications', category: 'PROFESSIONAL CORE', credits: 4, req: 'h: CS3301, 19AI301, CS3304, 19AI304' },
  { code: '19CS305', name: 'Computer Architecture', category: 'ENGINEERING SCIENCES', credits: 3, req: '-' },
  { code: '19AM508', name: 'Introduction to IoT', category: 'PROFESSIONAL CORE', credits: 3, req: '-' },
  { code: '19AI553', name: 'Advanced Java Web Applications', category: 'PROFESSIONAL CORE', credits: 3, req: 'h: CS3307, 19AI307' },
  { code: '19AI546', name: 'Web Server Programming', category: 'PROFESSIONAL CORE', credits: 3, req: '-' },
  { code: '19AI545', name: 'Modern Web Application Development', category: 'PROFESSIONAL CORE', credits: 3, req: 'h: 19AI414, CS3414' },
  { code: '19AI541', name: 'Cloud Computing', category: 'PROFESSIONAL CORE', credits: 4, req: 'h: CS1406, 19CS406' },
  { code: '19AI414', name: 'Fundamentals of Web Application Development', category: 'PROFESSIONAL CORE', credits: 5, req: '-' },
  { code: '19AI410', name: 'Introduction to Machine Learning', category: 'PROFESSIONAL CORE', credits: 3, req: '-' },
  { code: '19AI408', name: 'Data Structures', category: 'PROFESSIONAL CORE', credits: 3, req: 'h: CS3301, 19AI301, CS3304, 19AI304, 19AI307, CS3307' },
  { code: '19AI405', name: 'Fundamentals of Artificial Intelligence', category: 'PROFESSIONAL CORE', credits: 3, req: 'h: CS3301, 19AI301' },
  { code: '19AI404', name: 'Analysis of Algorithms', category: 'PROFESSIONAL CORE', credits: 3, req: 'h: CS3301, 19AI301, CS3304, 19AI304, 19AI307, CS3307' },
  { code: '19AI307', name: 'Object Oriented Programming using Java', category: 'PROFESSIONAL CORE', credits: 3, req: 'h: CS3304, 19AI304' },
  { code: '19AI305', name: 'Advanced C Programming', category: 'ENGINEERING SCIENCES', credits: 3, req: 'h: CS3304, 19AI304' },
  { code: '19AI304', name: 'Fundamentals of C Programming', category: 'ENGINEERING SCIENCES', credits: 3, req: '-' },
  { code: '19AI302', name: 'Engineering Design and Modelling', category: 'ENGINEERING SCIENCES', credits: 3, req: '-' },
  { code: '19AI301', name: 'Python Programming', category: 'ENGINEERING SCIENCES', credits: 3, req: '-' },
  { code: '19CY801', name: 'Environmental Sciences and Sustainability', category: 'BASIC SCIENCES', credits: 2, req: '-' },
  { code: '19CY205', name: 'Principles of Chemistry in Engineering', category: 'BASIC SCIENCES', credits: 4, req: '-' },
  { code: '19AG856', name: 'Process Engineering of Fruits and Vegetables', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19AG855', name: 'Urban Agriculture', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19AG854', name: 'Principles of Agricultural Engineering', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  // Added from CSE(CS) curriculum sheet (39 newly matched SBC/FC courses)
  { code: '19AI303', name: 'Engineering Mechanics and Product Development', category: 'ENGINEERING SCIENCES', credits: 3, req: '-' },
  { code: '19AI403', name: 'Introduction to Data Science', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19AI406', name: 'Digital Image Processing Techniques', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19AI407', name: 'Parallel Computing Architecture', category: 'PROFESSIONAL ELECTIVE', credits: 4, req: '-' },
  { code: '19AI409', name: 'Applied Artificial Intelligence', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: 'h: 19AI405, CS3405' },
  { code: '19AI411', name: 'Neural Networks', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19AI412', name: 'Web Data Mining', category: 'PROFESSIONAL ELECTIVE', credits: 4, req: '-' },
  { code: '19AI413', name: 'Deep Learning and its Applications', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19AI505', name: 'Reinforcement Learning', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19AI509', name: 'Concepts of Virtual and Augmented Reality', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19AI513', name: 'Game Programming', category: 'PROFESSIONAL ELECTIVE', credits: 4, req: '-' },
  { code: '19AI516', name: 'Big Data Mining and Analysis', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: 'h: 19AI408, CS3408, 19AI414, CS3414' },
  { code: '19AI517', name: 'Business Analytics', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19AI533', name: 'Introduction to Robotics', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19AI534', name: 'Kinematics and Dynamics of Robots', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19AI539', name: 'Mobile User Interface Development', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19AI540', name: 'Programming Mobile Devices', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19AI547', name: 'Blockchain for Business', category: 'PROFESSIONAL CORE', credits: 3, req: '-' },
  { code: '19AI550', name: 'Artificial Intelligence for Games', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19AM509', name: 'Industrial Internet of Things', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19CS416', name: 'Cloud Security', category: 'PROFESSIONAL CORE', credits: 3, req: '-' },
  { code: '19CS417', name: 'Ethical Hacking Techniques', category: 'PROFESSIONAL CORE', credits: 3, req: '-' },
  { code: '19CS418', name: 'Cyber Law and Compliance', category: 'PROFESSIONAL CORE', credits: 3, req: '-' },
  { code: '19CS419', name: 'Digital Forensics and Digital Investigations', category: 'PROFESSIONAL CORE', credits: 3, req: '-' },
  { code: '19CS420', name: 'Prototyping of IoT Systems', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19CS421', name: 'Edge Computing', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19CS529', name: 'Quantum Computing', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19CS545', name: 'Open Source Operating System', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19CS547', name: 'Fundamentals of Cryptocurrency', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19CS570', name: 'Entrepreneurship and Small Business Development', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19CS579', name: 'Generative AI Application Development', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19CS581', name: 'Network Infrastructure and Protocols', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19CS582', name: 'Enterprise Networking and Network Security', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: 'h: 19CS581, CS1581' },
  { code: '19CS583', name: 'Network Switching, Routing and Wireless Technologies', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: 'h: 19CS581, CS1581' },
  { code: '19CY601', name: 'Food Nutrition and Health Technology', category: 'OPEN ELECTIVE', credits: 2, req: '-' },
  { code: '19EC601', name: 'Electronic Packaging', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19EC602', name: 'Introduction to Micro Electro Mechanical Systems', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19EC603', name: 'Fuzzy Logic Systems and ANN', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  { code: '19EC604', name: 'Consumer Electronics', category: 'OPEN ELECTIVE', credits: 3, req: '-' },
  // Added from AIDS curriculum sheet (6 newly matched SBC/FC courses)
  { code: '19AI555', name: 'Exploratory Data Analysis', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19AM401', name: 'Time Series Analysis and Forecasting', category: 'PROFESSIONAL ELECTIVE', credits: 4, req: '-' },
  { code: '19CS549', name: 'UI and UX Design', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19EC408', name: 'Microprocessor and Microcontroller', category: 'PROFESSIONAL ELECTIVE', credits: 4, req: '-' },
  { code: '19EC503', name: 'Digital Image Processing', category: 'PROFESSIONAL ELECTIVE', credits: 3, req: '-' },
  { code: '19MA219', name: 'Transforms and its Applications', category: 'BASIC SCIENCES', credits: 4, req: '-' },
];

const CSE_ONLY_SBC_FC = new Set(['19CS409', '19MA201', '19MA206']);

const CSE_CS_ONLY_SBC_FC = new Set([
  '19AI303', '19AI403', '19AI406', '19AI407', '19AI409', '19AI411', '19AI412', '19AI413',
  '19AI505', '19AI509', '19AI513', '19AI516', '19AI517', '19AI533', '19AI534', '19AI539',
  '19AI540', '19AI547', '19AI550', '19AM509', '19CS416', '19CS417', '19CS418', '19CS419',
  '19CS420', '19CS421', '19CS529', '19CS545', '19CS547', '19CS570', '19CS579', '19CS581',
  '19CS582', '19CS583', '19CY601', '19EC601', '19EC602', '19EC603', '19EC604',
]);

const AIDS_ONLY_SBC_FC = new Set([
  '19AI555', '19AM401', '19CS549', '19EC408', '19EC503', '19MA219',
]);

/**
 * Exact intersection of the AIDS curriculum sheet with the 204-course SBC/FC list (105 courses).
 */
const AIDS_SBC_FC_CODES = new Set([
  '19AI301', '19AI302', '19AI303', '19AI304', '19AI305', '19AI307', '19AI403', '19AI404',
  '19AI405', '19AI406', '19AI407', '19AI408', '19AI409', '19AI410', '19AI411', '19AI412',
  '19AI413', '19AI414', '19AI505', '19AI509', '19AI513', '19AI516', '19AI517', '19AI533',
  '19AI534', '19AI539', '19AI540', '19AI541', '19AI545', '19AI547', '19AI550', '19AI553',
  '19AI555', '19AM401', '19AM508', '19AM509', '19CS305', '19CS404', '19CS405', '19CS406',
  '19CS407', '19CS408', '19CS409', '19CS415', '19CS416', '19CS417', '19CS418', '19CS419',
  '19CS420', '19CS421', '19CS529', '19CS545', '19CS547', '19CS549', '19CS570', '19CS579',
  '19CS581', '19CS582', '19CS583', '19CY601', '19EC408', '19EC503', '19EC601', '19EC602',
  '19EC603', '19EC604', '19EE305', '19EE309', '19EE404', '19EN101', '19EN105', '19EN108',
  '19EN605', '19EN616', '19EN619', '19EN624', '19EY708', '19EY709', '19EY710', '19EY711',
  '19EY712', '19GE624', '19GE625', '19GE626', '19GE627', '19GE628', '19GE629', '19HS602',
  '19HS801', '19MA211', '19MA219', '19MA220', '19MA222', '19ME529', '19ME533', '19MS154',
  '19MS155', '19MS156', '19PH601', '19PH602', '19PH603', '19PH604', '19TD604', '19TD608',
  '19TD609',
]);

/**
 * Exact intersection of the AIML curriculum sheet with the 204-course SBC/FC list (103 courses).
 */
const AIML_SBC_FC_CODES = new Set([
  '19AI301', '19AI302', '19AI303', '19AI304', '19AI305', '19AI307', '19AI403', '19AI404',
  '19AI405', '19AI406', '19AI407', '19AI408', '19AI409', '19AI410', '19AI411', '19AI412',
  '19AI413', '19AI414', '19AI505', '19AI509', '19AI513', '19AI516', '19AI517', '19AI533',
  '19AI534', '19AI539', '19AI540', '19AI541', '19AI545', '19AI547', '19AI550', '19AI553',
  '19AI555', '19AM401', '19AM508', '19AM509', '19CS305', '19CS404', '19CS405', '19CS406',
  '19CS407', '19CS408', '19CS409', '19CS415', '19CS416', '19CS417', '19CS418', '19CS419',
  '19CS420', '19CS421', '19CS529', '19CS545', '19CS547', '19CS549', '19CS570', '19CS579',
  '19CS581', '19CS582', '19CS583', '19CY601', '19EC601', '19EC602', '19EC603', '19EC604',
  '19EE305', '19EE309', '19EE404', '19EN101', '19EN105', '19EN108', '19EN605', '19EN616',
  '19EN619', '19EN624', '19EY708', '19EY709', '19EY710', '19EY711', '19EY712', '19GE624',
  '19GE625', '19GE626', '19GE627', '19GE628', '19GE629', '19HS602', '19HS801', '19MA211',
  '19MA219', '19MA220', '19MA222', '19ME529', '19ME533', '19MS154', '19MS155', '19MS156',
  '19PH601', '19PH602', '19PH603', '19PH604', '19TD604', '19TD608', '19TD609',
]);

/**
 * Exact category differences between the CSE HTML curriculum and the CSE(CS) curriculum sheet.
 * Credit weights are 100% identical across all overlapping courses.
 */
const CSE_CS_CATEGORY_OVERRIDES: Record<string, CourseCategory> = {
  '19AI307': 'ENGINEERING SCIENCES',
  '19AI410': 'PROFESSIONAL ELECTIVE',
  '19AI545': 'PROFESSIONAL ELECTIVE',
  '19AI553': 'PROFESSIONAL ELECTIVE',
  '19AM508': 'PROFESSIONAL ELECTIVE',
  '19CS305': 'PROFESSIONAL ELECTIVE',
  '19MA211': 'BASIC SCIENCES',
  '19MA220': 'BASIC SCIENCES',
};

/**
 * Exact category differences between BASE_COURSES and the AIDS curriculum sheet.
 * Credit weights are 100% identical across all overlapping courses.
 */
const AIDS_CATEGORY_OVERRIDES: Record<string, CourseCategory> = {
  '19AI307': 'ENGINEERING SCIENCES',
  '19AI403': 'PROFESSIONAL CORE',
  '19AI406': 'PROFESSIONAL CORE',
  '19AI407': 'PROFESSIONAL CORE',
  '19AI409': 'PROFESSIONAL CORE',
  '19AI411': 'PROFESSIONAL CORE',
  '19AI412': 'PROFESSIONAL CORE',
  '19AI413': 'PROFESSIONAL CORE',
  '19AI541': 'PROFESSIONAL ELECTIVE',
  '19AI545': 'PROFESSIONAL ELECTIVE',
  '19AI547': 'PROFESSIONAL ELECTIVE',
  '19AI553': 'PROFESSIONAL ELECTIVE',
  '19AM508': 'PROFESSIONAL ELECTIVE',
  '19CS305': 'PROFESSIONAL ELECTIVE',
  '19CS407': 'PROFESSIONAL ELECTIVE',
  '19CS408': 'PROFESSIONAL ELECTIVE',
  '19CS409': 'PROFESSIONAL ELECTIVE',
  '19CS415': 'PROFESSIONAL ELECTIVE',
  '19CS416': 'PROFESSIONAL ELECTIVE',
  '19CS417': 'PROFESSIONAL ELECTIVE',
  '19CS418': 'PROFESSIONAL ELECTIVE',
  '19CS419': 'PROFESSIONAL ELECTIVE',
  '19MA211': 'PROFESSIONAL CORE',
  '19MA220': 'BASIC SCIENCES',
};

/**
 * Exact category differences between BASE_COURSES and the AIML curriculum sheet.
 * Credit weights are 100% identical across all overlapping courses.
 */
const AIML_CATEGORY_OVERRIDES: Record<string, CourseCategory> = {
  '19AI307': 'ENGINEERING SCIENCES',
  '19AI406': 'PROFESSIONAL CORE',
  '19AI409': 'PROFESSIONAL CORE',
  '19AI411': 'PROFESSIONAL CORE',
  '19AI413': 'PROFESSIONAL CORE',
  '19AI505': 'PROFESSIONAL CORE',
  '19AI541': 'PROFESSIONAL ELECTIVE',
  '19AI545': 'PROFESSIONAL ELECTIVE',
  '19AI547': 'PROFESSIONAL ELECTIVE',
  '19AI553': 'PROFESSIONAL ELECTIVE',
  '19AM508': 'PROFESSIONAL ELECTIVE',
  '19CS305': 'PROFESSIONAL ELECTIVE',
  '19CS407': 'PROFESSIONAL ELECTIVE',
  '19CS408': 'PROFESSIONAL ELECTIVE',
  '19CS409': 'PROFESSIONAL ELECTIVE',
  '19CS415': 'PROFESSIONAL ELECTIVE',
  '19CS416': 'PROFESSIONAL ELECTIVE',
  '19CS417': 'PROFESSIONAL ELECTIVE',
  '19CS418': 'PROFESSIONAL ELECTIVE',
  '19CS419': 'PROFESSIONAL ELECTIVE',
  '19MA211': 'BASIC SCIENCES',
  '19MA220': 'BASIC SCIENCES',
};

const BASE_COURSE_MAP = new Map(BASE_COURSES.map((c) => [c.code, c]));

/**
 * Available catalog strictly restricted to the official 204-course SBC/FC list.
 * Courses present in CSE, CSE(CS), AIDS, or AIML curricula retain their exact credits,
 * requisites, eligible departments, and department-specific categories.
 */
export const COURSES: Course[] = SBC_FC_ENTRIES.map((entry) => {
  const base = BASE_COURSE_MAP.get(entry.code);
  if (base) {
    const eligibleDepts: CurriculumDept[] = [];
    const deptCategory: Partial<Record<CurriculumDept, CourseCategory>> = {};

    const inCse = !CSE_CS_ONLY_SBC_FC.has(entry.code) && !AIDS_ONLY_SBC_FC.has(entry.code);
    const inCseCs = !CSE_ONLY_SBC_FC.has(entry.code) && !AIDS_ONLY_SBC_FC.has(entry.code);
    const inAids = AIDS_SBC_FC_CODES.has(entry.code);
    const inAiml = AIML_SBC_FC_CODES.has(entry.code);

    if (inCse) {
      eligibleDepts.push('CSE');
      deptCategory.CSE = base.category;
    }
    if (inCseCs) {
      eligibleDepts.push('CSE(CS)');
      deptCategory['CSE(CS)'] = CSE_CS_CATEGORY_OVERRIDES[entry.code] ?? base.category;
    }
    if (inAids) {
      eligibleDepts.push('AIDS');
      deptCategory.AIDS = AIDS_CATEGORY_OVERRIDES[entry.code] ?? base.category;
    }
    if (inAiml) {
      eligibleDepts.push('AIML');
      deptCategory.AIML = AIML_CATEGORY_OVERRIDES[entry.code] ?? base.category;
    }

    return {
      ...base,
      name: base.name,
      track: entry.track,
      creditsKnown: true,
      eligibleDepts,
      deptCategory,
    };
  }
  return {
    code: entry.code,
    name: entry.name,
    category: 'OTHERS' as CourseCategory,
    credits: 0,
    req: '-',
    track: entry.track,
    creditsKnown: false,
  };
});

export function resolveCurriculumDept(department?: string | null): CurriculumDept {
  const normalized = (department ?? '').trim().toUpperCase();
  if (normalized === 'CSE(CS)') return 'CSE(CS)';
  if (normalized === 'AIDS') return 'AIDS';
  if (normalized === 'AIML') return 'AIML';
  return 'CSE';
}

/**
 * Returns the department when its official curriculum sheet is loaded for strict intersection
 * with the 204-course SBC/FC list ('CSE' => 63, 'CSE(CS)' => 99, 'AIDS' => 105, 'AIML' => 103), or null otherwise.
 */
export function getRestrictedDeptList(department?: string | null): CurriculumDept | null {
  const normalized = (department ?? '').trim().toUpperCase();
  if (normalized === 'CSE') return 'CSE';
  if (normalized === 'CSE(CS)') return 'CSE(CS)';
  if (normalized === 'AIDS') return 'AIDS';
  if (normalized === 'AIML') return 'AIML';
  return null;
}

export function isCourseEligibleForDept(
  course: Course,
  department?: string | null,
): boolean {
  const restrictedDept = getRestrictedDeptList(department);
  if (!restrictedDept) return true;
  return course.eligibleDepts?.includes(restrictedDept) ?? false;
}

/**
 * Returns the strictly allotted Term-1 track when a student is assigned only 'SBC' or only 'FC'.
 * Returns null for 'SBC & FC' or when no student allocation is linked.
 */
export function getRestrictedTrack(termType?: string | null): CourseTrack | null {
  const normalized = (termType ?? '').trim().toUpperCase();
  if (normalized === 'SBC') return 'SBC';
  if (normalized === 'FC') return 'FC';
  return null;
}

export function isCourseEligibleForTrack(
  course: Course,
  termType?: string | null,
): boolean {
  const restrictedTrack = getRestrictedTrack(termType);
  if (!restrictedTrack) return true;
  return course.track === restrictedTrack;
}

export function getCourseCategoryForDept(
  course: Course,
  dept: CurriculumDept = 'CSE',
): CourseCategory {
  return course.deptCategory?.[dept] ?? course.category;
}

export function formatCreditSource(eligibleDepts?: CurriculumDept[]): string {
  if (!eligibleDepts || eligibleDepts.length === 0) {
    return 'Not listed in CSE, CSE(CS), AIDS, or AIML sheet';
  }
  if (eligibleDepts.length === 1) {
    return `${eligibleDepts[0]} curriculum`;
  }
  if (eligibleDepts.length === 2) {
    return `${eligibleDepts[0]} & ${eligibleDepts[1]} curricula`;
  }
  return `${eligibleDepts.slice(0, -1).join(', ')} & ${eligibleDepts[eligibleDepts.length - 1]} curricula`;
}

export const COURSE_MAP: Map<string, Course> = new Map(
  COURSES.map((course) => [course.code, course]),
);

export function isCourseAvailable(courseCode: string): boolean {
  return COURSE_MAP.has(courseCode);
}

export const ALL_CATEGORIES: CourseCategory[] = Array.from(
  new Set(COURSES.map((c) => c.category)),
).sort() as CourseCategory[];

export const ALL_CREDIT_OPTIONS: number[] = Array.from(
  new Set(COURSES.filter((c) => c.creditsKnown !== false).map((c) => c.credits)),
).sort((a, b) => a - b);

export const CATEGORY_LABELS: Record<CourseCategory, string> = {
  'OPEN ELECTIVE': 'Open Elective',
  'PROFESSIONAL ELECTIVE': 'Professional Elective',
  'PROFESSIONAL CORE': 'Professional Core',
  'HUMANITIES AND SCIENCES': 'Humanities & Sciences',
  'BASIC SCIENCES': 'Basic Sciences',
  'ENGINEERING SCIENCES': 'Engineering Sciences',
  'MANDATORY COURSES': 'Mandatory Courses',
  'EMPLOYABILITY ENHANCEMENT COURSES': 'Employability Enhancement',
  OTHERS: 'Others',
};

export const CATEGORY_TEXT_COLORS: Record<CourseCategory, string> = {
  'OPEN ELECTIVE': 'text-teal-800 dark:text-teal-400',
  'PROFESSIONAL ELECTIVE': 'text-violet-800 dark:text-violet-400',
  'PROFESSIONAL CORE': 'text-pine-700 dark:text-emerald-400',
  'HUMANITIES AND SCIENCES': 'text-rose-800 dark:text-rose-400',
  'BASIC SCIENCES': 'text-sky-800 dark:text-sky-400',
  'ENGINEERING SCIENCES': 'text-cyan-800 dark:text-cyan-400',
  'MANDATORY COURSES': 'text-amber-800 dark:text-amber-400',
  'EMPLOYABILITY ENHANCEMENT COURSES': 'text-emerald-800 dark:text-emerald-400',
  OTHERS: 'text-zinc-600 dark:text-zinc-400',
};

export const CATEGORY_BAR_COLORS: Record<CourseCategory, string> = {
  'OPEN ELECTIVE': 'bg-teal-700 dark:bg-teal-400',
  'PROFESSIONAL ELECTIVE': 'bg-violet-700 dark:bg-violet-400',
  'PROFESSIONAL CORE': 'bg-pine-700 dark:bg-emerald-400',
  'HUMANITIES AND SCIENCES': 'bg-rose-700 dark:bg-rose-400',
  'BASIC SCIENCES': 'bg-sky-700 dark:bg-sky-400',
  'ENGINEERING SCIENCES': 'bg-cyan-700 dark:bg-cyan-400',
  'MANDATORY COURSES': 'bg-amber-700 dark:bg-amber-400',
  'EMPLOYABILITY ENHANCEMENT COURSES': 'bg-emerald-700 dark:bg-emerald-400',
  OTHERS: 'bg-zinc-500 dark:bg-zinc-400',
};

/**
 * Parses prerequisite strings like "h: CS3301, 19AI301, CS3304, 19AI304"
 * into individual codes for clickable navigation.
 */
export function parseRequisiteCodes(req: string): string[] {
  if (!req || req.trim() === '-') return [];
  const cleaned = req.replace(/^[a-z]+:\s*/i, '');
  return cleaned
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * Formats a short, clean label for table cells.
 */
export function formatCategory(category: CourseCategory): string {
  return CATEGORY_LABELS[category] ?? category;
}
