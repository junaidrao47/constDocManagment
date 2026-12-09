import bcrypt from "bcryptjs";
import { closeDatabase, initializeDatabase, AppDataSource } from "../config/database";
import { IndustryEntity } from "../entities/industry.entity";
import { LocationEntity } from "../entities/location.entity";
import { ServiceEntity } from "../entities/service.entity";
import { WorkerRangeEntity } from "../entities/worker-range.entity";
import { PackageEntity } from "../modules/packages/package.entity";
import { CategoryEntity } from "../modules/categories/category.entity";
import { QuotationEntity } from "../modules/quotations/quotation.entity";
import { UserEntity, UserRole } from "../modules/users/user.entity";
import { ServiceRequiredDocumentEntity } from "../modules/documents/service-required-document.entity";
import { AppSettingEntity } from "../entities/app-setting.entity";

export const PHASE0_PASSWORDS = {
  admin: "AdminPassword123!",
  manager: "ManagerPassword123!",
  agent: "AgentPassword123!",
  customer: "CustomerPassword123!",
} as const;

async function upsertUser(email: string, name: string, role: UserRole, password: string) {
  const repository = AppDataSource.getRepository(UserEntity);
  let user = await repository.findOne({ where: { email } });
  if (!user) user = repository.create({ email });
  user.name = name;
  user.role = role;
  user.isActive = true;
  user.passwordHash = await bcrypt.hash(password, 12);
  return repository.save(user);
}

/** A bilingual checklist item (customer upload requirement). */
interface DocItem {
  en: string;
  es: string;
}

/**
 * Grupo G2H launch catalog (client questionnaire, 2026-11, Appendices A–D).
 *
 * This is DATA ONLY. Everything here is admin-editable after seeding — names, descriptions,
 * per-service document checklists, package templates and pricing settings. Deliberately:
 *   - No per-service business price (basePrice stays 0) — pricing is DB/Admin-driven via worker
 *     ranges, location multipliers/fees and industry weights (Appendix C).
 *   - No package prices and no hard-coded service counts (Appendix B) — the owner confirms the
 *     commercial matrix in Admin before anything is published.
 */

/** General baseline uploads that apply to every service (Appendix D, "General / Todos"). */
const GENERAL_REQUIRED_DOCS: DocItem[] = [
  { en: "Applicant ID and contact", es: "Identificación y contacto del solicitante" },
  {
    en: "Company or representative information (if applicable)",
    es: "Datos de la empresa o representante (cuando aplique)",
  },
  { en: "Property or project location", es: "Ubicación del inmueble o proyecto" },
  {
    en: "Authorization or power of attorney (where required)",
    es: "Autorización o poder (cuando proceda)",
  },
  { en: "Relevant prior documents", es: "Documentos previos relacionados" },
];

/**
 * The 10-category Grupo G2H service architecture (Appendix A), each with its Appendix-D
 * service-specific upload baseline. `name` (the unique admin key) is the English name.
 */
const SERVICE_CATALOG: Array<{
  nameEn: string;
  nameEs: string;
  descEn: string;
  descEs: string;
  docs: DocItem[];
}> = [
  {
    nameEn: "Civil Protection",
    nameEs: "Protección Civil",
    descEn:
      "Internal Civil Protection programs, risk/vulnerability analysis, brigade training, drills, internal audits and compliance support.",
    descEs:
      "Programas Internos de Protección Civil, análisis de riesgos y vulnerabilidad, capacitación de brigadas, simulacros, auditorías y asesoría de cumplimiento.",
    docs: [
      { en: "Site plans or layout", es: "Planos o croquis del inmueble" },
      { en: "Floor area and occupancy", es: "Superficie y ocupación" },
      { en: "Activity and risks", es: "Actividad y riesgos" },
      { en: "Equipment inventory", es: "Inventario de equipo" },
      { en: "Prior PIPC or permits (if any)", es: "PIPC o licencias previas (si existen)" },
      { en: "Process and substance information", es: "Información de procesos y sustancias" },
      { en: "Emergency response personnel", es: "Responsables de emergencia" },
    ],
  },
  {
    nameEn: "Architecture",
    nameEs: "Arquitectura",
    descEn:
      "Topographic surveys, technical reports, architectural plans/projects, remodeling/expansion, signage planning, construction supervision and land-use support.",
    descEs:
      "Levantamientos topográficos, memorias técnicas, planos/proyectos arquitectónicos, ampliación/remodelación, señalización, supervisión y apoyo de uso de suelo.",
    docs: [
      { en: "Property documentation", es: "Documentación del predio" },
      { en: "Existing plans", es: "Planos existentes" },
      { en: "Surveys", es: "Levantamientos" },
      { en: "Project requirements", es: "Necesidades del proyecto" },
      { en: "Photographs", es: "Fotografías" },
      { en: "Land-use restrictions", es: "Restricciones de uso de suelo" },
      { en: "Technical files", es: "Archivos técnicos" },
    ],
  },
  {
    nameEn: "Environmental Compliance",
    nameEs: "Cumplimiento Ambiental",
    descEn:
      "Environmental impact/risk studies, permits/licenses, waste-management plans, environmental diagnostics and emergency/contingency planning.",
    descEs:
      "MIA y otros estudios ambientales, estudios de riesgo, licencias, planes de residuos, diagnósticos y planes de emergencia/contingencia ambiental.",
    docs: [
      { en: "Project or process description", es: "Descripción del proyecto o proceso" },
      { en: "Plans", es: "Planos" },
      {
        en: "Raw materials, waste, emissions and water (as applicable)",
        es: "Materias primas, residuos, emisiones y agua (según aplique)",
      },
      { en: "Prior permits", es: "Permisos previos" },
      { en: "Site evidence", es: "Evidencia de sitio" },
      { en: "Existing studies", es: "Estudios existentes" },
    ],
  },
  {
    nameEn: "Permitting & Representation",
    nameEs: "Gestoría y Representación",
    descEn:
      "Filing/follow-up for certificates, zoning, land use, feasibility/no-affectation matters and municipal, state or federal procedures.",
    descEs:
      "Gestión y seguimiento de constancias, zonificación, uso de suelo, factibilidad, no afectación y trámites municipales, estatales o federales.",
    docs: [
      {
        en: "Representative ID and authorization",
        es: "Identificación y autorización del representante",
      },
      { en: "Corporate documents", es: "Documentos corporativos" },
      { en: "Property ownership or possession", es: "Propiedad o posesión del inmueble" },
      { en: "Prior certificates or permits", es: "Constancias o licencias previas" },
      { en: "Filing receipts", es: "Acuses" },
      { en: "Authority fees and requirements", es: "Derechos y requisitos de la autoridad" },
    ],
  },
  {
    nameEn: "Construction",
    nameEs: "Construcción",
    descEn:
      "Residential construction, minor/major works, adaptations and project-related technical works.",
    descEs:
      "Construcción de vivienda, obra menor/mayor, adecuaciones y trabajos técnicos asociados al proyecto.",
    docs: [
      { en: "Project scope", es: "Alcance del proyecto" },
      { en: "Plans or project", es: "Planos o proyecto" },
      { en: "Property documents", es: "Documentos del predio" },
      { en: "Applicable permits", es: "Permisos aplicables" },
      { en: "Specifications", es: "Especificaciones" },
      { en: "Quantities and materials", es: "Cantidades y materiales" },
      { en: "Construction schedule", es: "Calendario de obra" },
      { en: "Site access", es: "Acceso al sitio" },
    ],
  },
  {
    nameEn: "Conservation & Maintenance",
    nameEs: "Conservación y Mantenimiento",
    descEn:
      "Preventive/corrective maintenance, roofing/covers, façades, painting, waterproofing, installations and property conservation.",
    descEs:
      "Mantenimiento preventivo/correctivo, cubiertas, fachadas, pintura, impermeabilización, instalaciones y conservación de inmuebles.",
    docs: [
      { en: "Scope", es: "Alcance" },
      { en: "Photos and current condition", es: "Fotos y condición actual" },
      { en: "Areas to service", es: "Áreas a intervenir" },
      { en: "Maintenance history", es: "Historial de mantenimiento" },
      { en: "Specifications and equipment", es: "Especificaciones y equipos" },
      { en: "Access restrictions", es: "Restricciones de acceso" },
    ],
  },
  {
    nameEn: "Technical Opinions & Certifications",
    nameEs: "Dictaminación y Certificaciones Técnicas",
    descEn:
      "Structural opinions/certificates, electrical/gas installation reviews and expert reports, subject to qualified specialist and applicable authority.",
    descEs:
      "Dictámenes/constancias estructurales, revisiones de instalaciones eléctricas o de gas y peritajes, según especialista y autoridad aplicable.",
    docs: [
      { en: "Plans", es: "Planos" },
      { en: "Available reports or calculations", es: "Memorias o cálculos disponibles" },
      { en: "Installation and equipment data", es: "Datos de instalaciones y equipos" },
      { en: "Prior reports", es: "Reportes previos" },
      { en: "Evidence and inspections", es: "Evidencias e inspecciones" },
      { en: "Specialist requirements", es: "Requisitos del especialista" },
    ],
  },
  {
    nameEn: "Industrial Safety",
    nameEs: "Seguridad Industrial",
    descEn:
      "Fire-risk studies, manuals/procedures, process-risk analysis, consequence analysis and industrial/occupational safety support.",
    descEs:
      "Estudios de riesgo de incendio, manuales/procedimientos, análisis de riesgos de proceso, análisis de consecuencias y seguridad e higiene.",
    docs: [
      { en: "Number of workers", es: "Número de trabajadores" },
      { en: "Processes and activities", es: "Procesos y actividades" },
      { en: "Machinery and equipment", es: "Maquinaria y equipos" },
      { en: "Relevant substances", es: "Sustancias relevantes" },
      { en: "Facility layout", es: "Layout de la planta" },
      { en: "Safety history and documentation", es: "Historial y documentación de seguridad" },
      { en: "Programs and evidence", es: "Programas y evidencias" },
    ],
  },
  {
    nameEn: "STPS Compliance & Training",
    nameEs: "Cumplimiento STPS y Capacitación",
    descEn:
      "Workplace-safety compliance and training, brigades, first aid, work at height, fire prevention/response and other applicable training.",
    descEs:
      "Cumplimiento de seguridad laboral, capacitación, brigadas, primeros auxilios, trabajo en alturas, prevención/combate de incendios y cursos aplicables.",
    docs: [
      { en: "Workplace information", es: "Datos del centro de trabajo" },
      { en: "Participants (where applicable)", es: "Participantes (cuando aplique)" },
      { en: "Roles and activities", es: "Puestos y actividades" },
      { en: "Training needs", es: "Necesidades de capacitación" },
      { en: "Prior programs or certificates", es: "Programas o constancias previas" },
      {
        en: "Course or compliance documentation",
        es: "Documentación del curso o cumplimiento",
      },
    ],
  },
  {
    nameEn: "Other Technical Services",
    nameEs: "Otros Servicios Técnicos",
    descEn:
      "Drone support, signage, risk diagnostics, GIS, climatological products, safety equipment and georeferenced photographic reports.",
    descEs:
      "Apoyo con dron, señalización, diagnósticos de riesgo, SIG, productos climatológicos, equipos de seguridad y reportes fotográficos georreferenciados.",
    docs: [
      { en: "Location", es: "Ubicación" },
      { en: "Scope", es: "Alcance" },
      { en: "Photographs", es: "Fotografías" },
      { en: "Plans", es: "Planos" },
      { en: "Coordinates", es: "Coordenadas" },
      {
        en: "Access or flight authorizations (where applicable)",
        es: "Autorizaciones de acceso o vuelo (cuando procedan)",
      },
      { en: "Inventories and equipment", es: "Inventarios y equipos" },
      { en: "Deliverables", es: "Entregables" },
    ],
  },
];

/**
 * Five configurable commercial package templates (Appendix B). Names + descriptions only:
 * NO fixed price (price stays 0) and NO hard-coded included-service list, until the owner
 * confirms the commercial matrix in Admin. `durationDays` is a required column, so it carries
 * a neutral 30-day placeholder (one-time/monthly/annual/custom terms are set per package later).
 */
const PACKAGE_TEMPLATES: Array<{
  type: string;
  nameEn: string;
  nameEs: string;
  descEn: string;
  descEs: string;
  sortOrder: number;
}> = [
  {
    type: "basic",
    nameEn: "Basic",
    nameEs: "Básico",
    descEn:
      "Essential support for one primary need; portal, documents, status tracking, quotation/invoice and standard reminders.",
    descEs:
      "Soporte esencial para un trámite o necesidad principal; portal, documentos, seguimiento, cotización/factura y recordatorios estándar.",
    sortOrder: 1,
  },
  {
    type: "standard",
    nameEn: "Standard",
    nameEs: "Estándar",
    descEn:
      "For SMEs with multiple services; broader coverage, multiple active cases, renewal tracking and company-user access.",
    descEs:
      "Para PyMEs con varios servicios; mayor cobertura, múltiples casos activos, renovaciones y usuarios de empresa.",
    sortOrder: 2,
  },
  {
    type: "premium",
    nameEn: "Premium",
    nameEs: "Premium",
    descEn:
      "For higher volume/multiple locations; operational priority, multi-site tracking, priority support and expanded reporting.",
    descEs:
      "Para mayor volumen o varias ubicaciones; prioridad operativa, seguimiento multi-sitio, soporte prioritario y reportes ampliados.",
    sortOrder: 3,
  },
  {
    type: "enterprise",
    nameEn: "Enterprise",
    nameEs: "Empresarial",
    descEn:
      "For corporate/industrial clients: custom matrix, multiple locations/users, management reporting and negotiated workflows.",
    descEs:
      "Para corporativos/industrias: matriz a medida, múltiples ubicaciones/usuarios, reportes gerenciales y flujos negociados.",
    sortOrder: 4,
  },
  {
    type: "custom",
    nameEn: "Custom",
    nameEs: "Personalizado",
    descEn:
      "Bespoke combination validated by staff; scope, price, documents and term defined by quotation/contract.",
    descEs:
      "Combinación libre validada por el equipo; alcance, precio, documentos y vigencia definidos en cotización/contrato.",
    sortOrder: 5,
  },
];

/**
 * Pricing/quotation settings (Appendix C) stored in the admin-editable `app_settings` KV store.
 * MXN and a 15-calendar-day default quotation validity; the contact inbox is the confirmed
 * brand address. Values are JSONB (string/number). All other pricing factors are already
 * entity-driven (worker ranges, location multipliers/fees, industry weights).
 */
const PRICING_SETTINGS: Array<{ key: string; value: string | number }> = [
  { key: "currency", value: "MXN" },
  { key: "quote_validity_days", value: 15 },
  { key: "payment_terms_days", value: 15 },
  { key: "contact_recipient_email", value: "contacto@grupog2h.com" },
];

async function seed() {
  await initializeDatabase();
  const userRepository = AppDataSource.getRepository(UserEntity);
  const admin = await upsertUser("admin@test.com", "Phase 0 Administrator", UserRole.Admin, PHASE0_PASSWORDS.admin);
  await upsertUser("manager@test.com", "Phase 0 Manager", UserRole.Manager, PHASE0_PASSWORDS.manager);
  await upsertUser("agent@test.com", "Phase 0 Agent", UserRole.Agent, PHASE0_PASSWORDS.agent);
  const customer = await upsertUser("customer@test.com", "Phase 0 Customer", UserRole.Customer, PHASE0_PASSWORDS.customer);
  // Second customer and agent support Phase E agent-customer assignment scoping.
  await upsertUser("customer2@test.com", "Demo Customer Two", UserRole.Customer, PHASE0_PASSWORDS.customer);
  await upsertUser("agent2@test.com", "Demo Agent Two", UserRole.Agent, PHASE0_PASSWORDS.agent);

  // Categories must exist before services/packages (every service/package needs one).
  // "general" matches the slug the migration inserts, so seeding stays consistent with
  // a DB that was migrated before being seeded.
  const categoryRepository = AppDataSource.getRepository(CategoryEntity);
  async function upsertCategory(slug: string, nameEn: string, nameEs: string, sortOrder: number) {
    const existing = await categoryRepository.findOne({ where: { slug } });
    if (existing) {
      existing.nameEn = nameEn; existing.nameEs = nameEs; existing.sortOrder = sortOrder; existing.isActive = true;
      return categoryRepository.save(existing);
    }
    return categoryRepository.save(categoryRepository.create({ slug, nameEn, nameEs, sortOrder, isActive: true }));
  }
  await upsertCategory("general", "General", "General", 0);
  const complianceCategory = await upsertCategory("compliance", "Compliance", "Cumplimiento", 1);

  const serviceRepository = AppDataSource.getRepository(ServiceEntity);
  // find-or-create (was an unconditional create that broke a second seed run on
  // the services unique name constraint).
  async function upsertService(name: string, descEn: string, descEs: string, basePrice: string) {
    const existing = await serviceRepository.findOne({ where: { name } });
    const row = existing ?? serviceRepository.create({ name });
    row.nameEn = name; row.nameEs = name;
    row.description = descEn; row.descriptionEn = descEn; row.descriptionEs = descEs;
    row.basePrice = basePrice; row.isActive = true; row.categoryId = complianceCategory.id;
    return serviceRepository.save(row);
  }
  const documentService = await upsertService("Construction Compliance Review", "Review and organize project compliance documents.", "Revisión y organización de documentos de cumplimiento del proyecto.", "25000");
  const safetyService = await upsertService("Site Safety Documentation", "Prepare and review site safety records.", "Preparación y revisión de registros de seguridad del sitio.", "18000");

  const industryRepository = AppDataSource.getRepository(IndustryEntity);
  const industry = await industryRepository.findOne({ where: { name: "Construction" } }) ?? await industryRepository.save(industryRepository.create({ name: "Construction", description: "General construction and contracting.", priceWeight: "1" }));
  await industryRepository.findOne({ where: { name: "Manufacturing" } }) ?? await industryRepository.save(industryRepository.create({ name: "Manufacturing", description: "Factory and production facilities.", priceWeight: "1.2" }));
  await industryRepository.findOne({ where: { name: "Logistics" } }) ?? await industryRepository.save(industryRepository.create({ name: "Logistics", description: "Warehousing and distribution.", priceWeight: "1.1" }));
  const locationRepository = AppDataSource.getRepository(LocationEntity);
  // Mexican demo locations. `location` (CDMX) backs the sample quotation seeded below.
  const location = await locationRepository.findOne({ where: { state: "Ciudad de México", city: "Ciudad de México" } }) ?? await locationRepository.save(locationRepository.create({ state: "Ciudad de México", city: "Ciudad de México", multiplier: "1.15", cityFee: "3500", isActive: true }));
  await locationRepository.findOne({ where: { state: "Nuevo León", city: "Monterrey" } }) ?? await locationRepository.save(locationRepository.create({ state: "Nuevo León", city: "Monterrey", multiplier: "1.10", cityFee: "3000", isActive: true }));
  await locationRepository.findOne({ where: { state: "Jalisco", city: "Guadalajara" } }) ?? await locationRepository.save(locationRepository.create({ state: "Jalisco", city: "Guadalajara", multiplier: "1.00", cityFee: "2500", isActive: true }));
  const workerRepository = AppDataSource.getRepository(WorkerRangeEntity);
  for (const range of [{ minWorkers: 1, maxWorkers: 10, basePrice: "15000" }, { minWorkers: 11, maxWorkers: 50, basePrice: "30000" }, { minWorkers: 51, maxWorkers: null, basePrice: "60000" }]) {
    const existing = range.maxWorkers === null
      ? await workerRepository.findOne({ where: { minWorkers: range.minWorkers } })
      : await workerRepository.findOne({ where: { minWorkers: range.minWorkers, maxWorkers: range.maxWorkers } });
    if (existing) { existing.basePrice = range.basePrice; existing.isActive = true; await workerRepository.save(existing); }
    else await workerRepository.save(workerRepository.create({ ...range, isActive: true }));
  }

  const packageRepository = AppDataSource.getRepository(PackageEntity);
  let packageEntity = await packageRepository.findOne({ where: { name: "Core Compliance Package" }, relations: { services: true } });
  if (!packageEntity) packageEntity = packageRepository.create({ name: "Core Compliance Package", type: "compliance", price: "40000", durationDays: 30 });
  packageEntity.type = "compliance";
  packageEntity.price = "40000";
  packageEntity.durationDays = 30;
  packageEntity.nameEn = "Core Compliance Package";
  packageEntity.nameEs = "Paquete Básico de Cumplimiento";
  packageEntity.descriptionEn = "Core compliance documentation package.";
  packageEntity.descriptionEs = "Paquete básico de documentación de cumplimiento.";
  packageEntity.categoryId = complianceCategory.id;
  packageEntity.services = [documentService, safetyService];
  await packageRepository.save(packageEntity);

  const quotationRepository = AppDataSource.getRepository(QuotationEntity);
  const quotation = await quotationRepository.findOne({ where: { customerId: customer.id, industryId: industry.id, locationId: location.id, status: "draft" } });
  if (!quotation) await quotationRepository.save(quotationRepository.create({ customerId: customer.id, industryId: industry.id, locationId: location.id, workerCount: 10, totalPrice: "48000", status: "draft", expiresAt: new Date(Date.now() + 30 * 86_400_000) }));

  // ---------------------------------------------------------------------------------------
  // Grupo G2H launch catalog (client questionnaire Appendices A–D). Additive and idempotent;
  // every row is admin-editable afterwards. The demo rows above are left untouched.
  // ---------------------------------------------------------------------------------------
  const servicesCategory = await upsertCategory("servicios", "Services", "Servicios", 2);
  const requiredDocRepository = AppDataSource.getRepository(ServiceRequiredDocumentEntity);

  const catalogServiceNames: string[] = [];
  for (const entry of SERVICE_CATALOG) {
    // Canonical unique key = English name, matching the existing upsertService convention.
    const existing = await serviceRepository.findOne({ where: { name: entry.nameEn } });
    const service = existing ?? serviceRepository.create({ name: entry.nameEn });
    service.nameEn = entry.nameEn;
    service.nameEs = entry.nameEs;
    service.description = entry.descEn;
    service.descriptionEn = entry.descEn;
    service.descriptionEs = entry.descEs;
    // basePrice stays 0 — per-service charges are configured in Admin (Appendix C), not seeded.
    service.basePrice = "0";
    service.isActive = true;
    service.categoryId = servicesCategory.id;
    const saved = await serviceRepository.save(service);
    catalogServiceNames.push(saved.nameEn);

    // Checklist = shared general baseline + this service's specific uploads (Appendix D).
    const docs = [...GENERAL_REQUIRED_DOCS, ...entry.docs];
    for (let i = 0; i < docs.length; i += 1) {
      const doc = docs[i];
      const existingDoc = await requiredDocRepository.findOne({
        where: { serviceId: saved.id, nameEn: doc.en },
      });
      const docRow = existingDoc ?? requiredDocRepository.create({ serviceId: saved.id });
      docRow.nameEn = doc.en;
      docRow.nameEs = doc.es;
      docRow.isRequired = true;
      docRow.sortOrder = i;
      await requiredDocRepository.save(docRow);
    }
  }

  // Five commercial package templates — names + descriptions only, no prices, no service counts.
  const catalogPackageNames: string[] = [];
  for (const template of PACKAGE_TEMPLATES) {
    const existing = await packageRepository.findOne({ where: { name: template.nameEn } });
    const pkg = existing ?? packageRepository.create({ name: template.nameEn });
    pkg.nameEn = template.nameEn;
    pkg.nameEs = template.nameEs;
    pkg.descriptionEn = template.descEn;
    pkg.descriptionEs = template.descEs;
    pkg.description = template.descEn;
    pkg.type = template.type;
    pkg.price = "0"; // no public price until the owner confirms the commercial matrix
    pkg.durationDays = 30; // required column; neutral placeholder, set per package in Admin
    pkg.categoryId = servicesCategory.id;
    pkg.sortOrder = template.sortOrder;
    pkg.isActive = true;
    // Intentionally no `services` — included-service counts are confirmed in Admin, not seeded.
    const savedPkg = await packageRepository.save(pkg);
    catalogPackageNames.push(savedPkg.nameEn);
  }

  // Pricing/quotation settings (Appendix C) in the admin-editable app_settings KV store.
  const appSettingRepository = AppDataSource.getRepository(AppSettingEntity);
  for (const setting of PRICING_SETTINGS) {
    const existing = await appSettingRepository.findOne({ where: { key: setting.key } });
    const row = existing ?? appSettingRepository.create({ key: setting.key });
    row.value = setting.value;
    row.updatedBy = admin.id;
    await appSettingRepository.save(row);
  }

  console.log(JSON.stringify({ admin: admin.email, users: { manager: "manager@test.com", agent: "agent@test.com", customer: "customer@test.com" }, passwords: PHASE0_PASSWORDS, services: [documentService.name, safetyService.name], package: packageEntity.name, launchCatalog: { services: catalogServiceNames, packages: catalogPackageNames, settings: PRICING_SETTINGS.map((s) => s.key) } }, null, 2));
}

seed().catch((error) => { console.error("[phase0:seed] failed", error); process.exitCode = 1; }).finally(() => closeDatabase());