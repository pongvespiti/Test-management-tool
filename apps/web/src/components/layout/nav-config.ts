import {
  AirVent,
  Bug,
  CalendarRange,
  ChartColumn,
  CirclePlay,
  ClipboardCheck,
  ClipboardList,
  Compass,
  Flag,
  Folders,
  GitCompareArrows,
  Grid3x3,
  Grid2x2,
  Layers,
  LayoutDashboard,
  ListChecks,
  ListPlus,
  ListTodo,
  ScrollText,
  Settings,
  ShieldUser,
  SlidersHorizontal,
  Smartphone,
  Stamp,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { isUnder, routes } from '@/lib/routes';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Exact match (dashboard) instead of prefix match. */
  exact?: boolean;
  /** Other path prefixes that belong to this item (e.g. runs under Test plans). */
  also?: string[];
  /** Path prefixes under `href` that belong to another item. */
  except?: string[];
  /** Waiting for the person (Model data approvals); none at 0. */
  waiting?: number;
}

export interface NavSection {
  title: string;
  items: NavItem[];
  /** The pages are shared by every project (shown beside the title). */
  allProjects?: boolean;
}

/** What the Products section depends on. */
export interface ProductsNavInput {
  /** The person may send requests to change model data (`MeDTO.catalog.propose`). */
  propose: boolean;
  /** Requests that wait; undefined = not for this person, or not known yet. */
  waiting?: number;
}

/** The product catalog: one list for all projects, so it has its place with or without a project. */
export const productsNav = ({ propose, waiting }: ProductsNavInput): NavSection => ({
  title: 'Products',
  allProjects: true,
  items: [
    {
      label: 'AC models',
      href: routes.catalog,
      icon: AirVent,
      except: [
        routes.catalogFunctions,
        routes.catalogAppSupport,
        routes.catalogCompare(),
        routes.catalogApprovals(),
      ],
    },
    { label: 'Function support', href: routes.catalogFunctions, icon: Grid3x3 },
    { label: 'App support plan', href: routes.catalogAppSupport, icon: CalendarRange },
    { label: 'Compare SW/EEPROM', href: routes.catalogCompare(), icon: GitCompareArrows },
    ...(propose
      ? [
          {
            label: 'Model data approvals',
            href: routes.catalogApprovals(),
            icon: Stamp,
            waiting,
          },
        ]
      : []),
  ],
});

/** Sidebar of a project: seven groups (2026-11-25 menu design, Products added 2026-12-22); items a role cannot use are hidden. */
export function projectNav(
  projectId: number,
  can: (permission: string) => boolean,
  products: ProductsNavInput,
): NavSection[] {
  const settings = routes.settingsGeneral(projectId);
  return [
    {
      title: 'Overview',
      items: [
        {
          label: 'Dashboard',
          href: routes.dashboard(projectId),
          icon: LayoutDashboard,
          exact: true,
        },
        { label: 'Reports', href: routes.reports(projectId), icon: ChartColumn },
      ],
    },
    {
      title: 'Testing',
      items: [
        { label: 'My work', href: routes.myWork(projectId), icon: ListTodo },
        { label: 'Test plans', href: routes.plans(projectId), icon: ClipboardList },
        { label: 'Test runs', href: routes.runs(projectId), icon: CirclePlay },
        { label: 'Exploratory', href: routes.sessions(projectId), icon: Compass },
        { label: 'Defects', href: routes.defects(projectId), icon: Bug },
      ],
    },
    {
      title: 'Planning',
      items: [
        { label: 'Releases', href: routes.releases(projectId), icon: Flag },
        ...(can('viewTeam')
          ? [{ label: 'Team', href: routes.team(projectId), icon: UsersRound }]
          : []),
      ],
    },
    {
      title: 'Lab',
      items: [
        {
          label: 'Devices',
          href: routes.devices(projectId),
          icon: Smartphone,
          also: [routes.settingsEnvLists(projectId)],
        },
        { label: 'Test stands', href: routes.stands(), icon: Grid2x2 },
      ],
    },
    {
      title: 'Library',
      items: [
        {
          label: 'Test cases',
          href: routes.cases(projectId),
          icon: ListChecks,
          also: [routes.import(projectId)],
        },
        { label: 'Requirements', href: routes.requirements(projectId), icon: ScrollText },
        { label: 'Shared steps', href: routes.sharedSteps(projectId), icon: Layers },
        { label: 'Case sets', href: routes.caseSets(projectId), icon: ListPlus },
        { label: 'Case reviews', href: routes.reviews(projectId), icon: ClipboardCheck },
      ],
    },
    productsNav(products),
    {
      title: 'Project settings',
      items: [
        { label: 'Members', href: routes.members(projectId), icon: Users },
        ...(can('manageSuites')
          ? [
              {
                label: 'Suites & fields',
                href: routes.settingsSuites(projectId),
                icon: SlidersHorizontal,
              },
            ]
          : []),
        ...(can('manageMembers') || can('manageTemplates') || can('manageIntegrations')
          ? [
              {
                label: 'Settings',
                href: settings,
                icon: Settings,
                also: [routes.settingsTemplates(projectId), routes.settingsIntegrations(projectId)],
              },
            ]
          : []),
      ],
    },
  ];
}

export const WORKSPACE_NAV: NavSection = {
  title: 'Workspace',
  items: [
    { label: 'Projects', href: routes.projects, icon: Folders, exact: true },
    { label: 'Test stands', href: routes.stands(), icon: Grid2x2 },
  ],
};

/** All a technician account sees. */
export const TECHNICIAN_NAV: NavSection = {
  title: 'Lab',
  items: [{ label: 'Test stands', href: routes.stands(), icon: Grid2x2 }],
};

export const ADMIN_NAV: NavSection = {
  title: 'Admin',
  items: [{ label: 'Users', href: routes.adminUsers, icon: ShieldUser }],
};

/** Sections shown for the current context. */
export function navSections(
  projectId: number | null,
  isAdmin: boolean,
  can: (permission: string) => boolean,
  products: ProductsNavInput,
  isTechnician = false,
): NavSection[] {
  if (isTechnician) return [TECHNICIAN_NAV];
  const sections = projectId
    ? projectNav(projectId, can, products)
    : [productsNav(products), WORKSPACE_NAV];
  return isAdmin ? [...sections, ADMIN_NAV] : sections;
}

/** Whether a nav item is the current page (or one of its sub pages). */
export function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href;
  if (item.except?.some((p) => isUnder(pathname, p))) return false;
  return isUnder(pathname, item.href) || (item.also ?? []).some((p) => isUnder(pathname, p));
}
