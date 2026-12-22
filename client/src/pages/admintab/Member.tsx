import { useMemo, useState } from "react";
import { Info, Search, X } from "lucide-react";

type MemberRecord = {
  id: string;
  name: string;
  role: "Athlete" | "Coach" | "Official" | "Volunteer";
  association: "URS RBA" | "CRBA" | "BRBA" | "PRBA";
  status: "Active" | "Inactive";
  lastActive: string;
};

// Sample directory data shown until the member API is connected.
const DEMO_MEMBERS: MemberRecord[] = [
  {
    id: "mem-001",
    name: "Rafael de la Cruz",
    role: "Athlete",
    association: "URS RBA",
    status: "Active",
    lastActive: "2 hours ago",
  },
  {
    id: "mem-002",
    name: "Maria Santos",
    role: "Coach",
    association: "CRBA",
    status: "Active",
    lastActive: "5 hours ago",
  },
  {
    id: "mem-003",
    name: "John Paul Reyes",
    role: "Official",
    association: "PRBA",
    status: "Active",
    lastActive: "Yesterday",
  },
  {
    id: "mem-004",
    name: "Ana Villanueva",
    role: "Athlete",
    association: "BRBA",
    status: "Active",
    lastActive: "2 days ago",
  },
  {
    id: "mem-005",
    name: "Mark Joseph Bautista",
    role: "Athlete",
    association: "URS RBA",
    status: "Inactive",
    lastActive: "3 weeks ago",
  },
  {
    id: "mem-006",
    name: "Grace Mendoza",
    role: "Volunteer",
    association: "CRBA",
    status: "Active",
    lastActive: "1 day ago",
  },
  {
    id: "mem-007",
    name: "Daniel Soriano",
    role: "Coach",
    association: "BRBA",
    status: "Active",
    lastActive: "4 hours ago",
  },
  {
    id: "mem-008",
    name: "Liza Fernandez",
    role: "Official",
    association: "PRBA",
    status: "Inactive",
    lastActive: "1 month ago",
  },
];

const statusStyles: Record<MemberRecord["status"], string> = {
  Active: "bg-emerald-100 text-emerald-800",
  Inactive: "bg-muted text-muted-foreground",
};

const ASSOCIATIONS: Array<"All Associations" | MemberRecord["association"]> = [
  "All Associations",
  "URS RBA",
  "CRBA",
  "BRBA",
  "PRBA",
];

const ROLES: Array<"All Roles" | MemberRecord["role"]> = [
  "All Roles",
  "Athlete",
  "Coach",
  "Official",
  "Volunteer",
];

const Member = () => {
  const [association, setAssociation] = useState<string>("All Associations");
  const [role, setRole] = useState<string>("All Roles");
  const [query, setQuery] = useState("");

  const filteredMembers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return DEMO_MEMBERS.filter((member) => {
      const matchesAssociation =
        association === "All Associations" || member.association === association;
      const matchesRole = role === "All Roles" || member.role === role;
      const matchesQuery =
        !normalizedQuery ||
        member.name.toLowerCase().includes(normalizedQuery) ||
        member.association.toLowerCase().includes(normalizedQuery) ||
        member.role.toLowerCase().includes(normalizedQuery);
      return matchesAssociation && matchesRole && matchesQuery;
    });
  }, [association, role, query]);

  const totalMembers = DEMO_MEMBERS.length;
  const activeAthletes = DEMO_MEMBERS.filter(
    (member) => member.role === "Athlete" && member.status === "Active"
  ).length;
  const certifiedCoaches = DEMO_MEMBERS.filter((member) => member.role === "Coach").length;
  const hasActiveFilters =
    association !== "All Associations" || role !== "All Roles" || query.trim() !== "";

  const clearFilters = () => {
    setAssociation("All Associations");
    setRole("All Roles");
    setQuery("");
  };

  return (
    <div className="p-4 sm:p-6">
      {/* Demo notice */}
      <div className="mb-6 flex items-start gap-3 rounded-xl border border-border bg-card p-4">
        <Info className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-sm text-muted-foreground">
          <p className="font-medium text-foreground">Sample directory data</p>
          <p className="mt-1">
            The member management API is not connected yet. These sample records are shown so the
            filters and table can be reviewed.
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground mb-2">Total Members</p>
          <h2 className="text-3xl font-bold text-primary">{totalMembers}</h2>
          <p className="text-emerald-700 text-sm mt-1">Sample records</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground mb-2">Active Athletes</p>
          <h2 className="text-3xl font-bold text-foreground">{activeAthletes}</h2>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground mb-2">Certified Coaches</p>
          <h2 className="text-3xl font-bold text-foreground">{certifiedCoaches}</h2>
        </div>
      </div>

      {/* Filters and Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 w-full">
          <div>
            <label htmlFor="member-search" className="block text-sm font-medium text-foreground mb-1">
              Search
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="member-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, role, association"
                className="w-full pl-9 pr-3 py-2 border border-input rounded-lg bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="member-association-filter"
              className="block text-sm font-medium text-foreground mb-1"
            >
              Association
            </label>
            <select
              id="member-association-filter"
              value={association}
              onChange={(e) => setAssociation(e.target.value)}
              className="w-full border border-input rounded-lg px-3 py-2 bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {ASSOCIATIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="member-role-filter"
              className="block text-sm font-medium text-foreground mb-1"
            >
              Role
            </label>
            <select
              id="member-role-filter"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full border border-input rounded-lg px-3 py-2 bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {ROLES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={clearFilters}
              disabled={!hasActiveFilters}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-input text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              Clear filters
            </button>
          </div>
        </div>
      </div>

      <p className="text-sm text-muted-foreground mb-3" role="status" aria-live="polite">
        Showing {filteredMembers.length} of {totalMembers} members
      </p>

      {/* Member Table */}
      <div className="bg-card rounded-xl border border-border overflow-x-auto">
        <table className="w-full min-w-[640px] table-auto">
          <caption className="sr-only">Sample member directory</caption>
          <thead>
            <tr className="bg-muted/50 text-left">
              <th scope="col" className="px-4 py-3">Name</th>
              <th scope="col" className="px-4 py-3">Role</th>
              <th scope="col" className="px-4 py-3">Association</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3">Last Active</th>
            </tr>
          </thead>
          <tbody>
            {filteredMembers.length === 0 ? (
              <tr className="border-t">
                <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                  No members match the selected filters.
                </td>
              </tr>
            ) : (
              filteredMembers.map((member) => (
                <tr key={member.id} className="border-t hover:bg-muted/50 transition-colors">
                  <td className="px-4 py-3 font-medium text-foreground">{member.name}</td>
                  <td className="px-4 py-3">{member.role}</td>
                  <td className="px-4 py-3">{member.association}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block px-2 py-1 text-xs font-medium rounded-full ${statusStyles[member.status]}`}
                    >
                      {member.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{member.lastActive}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Member;
