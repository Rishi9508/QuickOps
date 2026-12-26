
"use client";

import { useEffect, useState, type FormEvent } from "react";

type Page = "overview" | "requests" | "team";

type Agent = {
  id: string;
  name: string;
  skills: string[];
  capacityPoints: number;
  usedCapacity: number;
  remainingCapacity: number;
};

type RequestItem = {
  id: string;
  title: string;
  priority: number;
  createdAt: string;
  skill: string;
  effortPoints: number;
  assignment: {
    agentId: string;
    agentName: string | null;
  } | null;
  unassignedReason: string | null;
};

type RequestForm = {
  title: string;
  priority: string;
  skill: string;
  effortPoints: string;
};

const emptyForm: RequestForm = {
  title: "",
  priority: "2",
  skill: "api",
  effortPoints: "2"
};

export default function Home() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [activePage, setActivePage] = useState<Page>("overview");
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const [form, setForm] = useState<RequestForm>(emptyForm);
  const [editForm, setEditForm] = useState<RequestForm>(emptyForm);

  const selectedRequest = requests.find(
    request => request.id === selectedRequestId
  ) || null;

  useEffect(() => {
    function updatePage() {
      const page = window.location.hash.replace("#", "");

      if (
        page === "overview" ||
        page === "requests" ||
        page === "team"
      ) {
        setActivePage(page);
      } else {
        setActivePage("overview");
      }

      setMessage("");
      setError("");
      setShowForm(false);
      setSelectedRequestId(null);
      setEditing(false);
    }

    updatePage();
    window.addEventListener("hashchange", updatePage);

    return () => {
      window.removeEventListener("hashchange", updatePage);
    };
  }, []);

  async function loadData() {
    try {
      const [agentResponse, requestResponse] = await Promise.all([
        fetch("/api/agents"),
        fetch("/api/requests")
      ]);

      if (!agentResponse.ok || !requestResponse.ok) {
        throw new Error("Unable to load application data.");
      }

      const [agentData, requestData] = await Promise.all([
        agentResponse.json(),
        requestResponse.json()
      ]);

      setAgents(agentData);
      setRequests(requestData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function loadInitialData() {
      try {
        const [agentResponse, requestResponse] = await Promise.all([
          fetch("/api/agents"),
          fetch("/api/requests")
        ]);

        if (!agentResponse.ok || !requestResponse.ok) {
          throw new Error("Unable to load application data.");
        }

        const [agentData, requestData] = await Promise.all([
          agentResponse.json(),
          requestResponse.json()
        ]);

        if (active) {
          setAgents(agentData);
          setRequests(requestData);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Something went wrong."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadInitialData();

    return () => {
      active = false;
    };
  }, []);

  async function createRequest(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          ...form,
          priority: Number(form.priority),
          effortPoints: Number(form.effortPoints)
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to create request.");
      }

      setMessage(`Request ${data.request.id} created successfully.`);
      setForm(emptyForm);
      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  function openRequest(request: RequestItem) {
    setSelectedRequestId(request.id);
    setEditing(false);
    setEditForm({
      title: request.title,
      priority: String(request.priority),
      skill: request.skill,
      effortPoints: String(request.effortPoints)
    });
    setMessage("");
    setError("");
  }

  function closeRequest() {
    setSelectedRequestId(null);
    setEditing(false);
  }

  async function updateRequest(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!selectedRequest) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/requests", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          id: selectedRequest.id,
          ...editForm,
          priority: Number(editForm.priority),
          effortPoints: Number(editForm.effortPoints)
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to update request.");
      }

      setMessage(`Request ${selectedRequest.id} updated successfully.`);
      setEditing(false);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteRequest() {
    if (!selectedRequest) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${selectedRequest.title}"?`
    );

    if (!confirmed) return;

    setDeleting(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `/api/requests?id=${encodeURIComponent(selectedRequest.id)}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to delete request.");
      }

      const deletedId = selectedRequest.id;

      setSelectedRequestId(null);
      setEditing(false);
      setMessage(`Request ${deletedId} deleted successfully.`);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setDeleting(false);
    }
  }

  async function runAssignments() {
    setRunning(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/assignments/run", {
        method: "POST"
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Assignment failed.");
      }

      setMessage(
        `Assignment completed. ${data.assignedCount} new requests assigned.`
      );

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setRunning(false);
    }
  }

  const assignedCount = requests.filter(
    request => request.assignment !== null
  ).length;

  const pendingCount = requests.length - assignedCount;

  const filteredRequests = requests.filter(request => {
    const matchesSearch =
      request.id.toLowerCase().includes(search.toLowerCase()) ||
      request.title.toLowerCase().includes(search.toLowerCase());

    const matchesPriority =
      priorityFilter === "all" ||
      request.priority.toString() === priorityFilter;

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "assigned" && request.assignment !== null) ||
      (statusFilter === "unassigned" && request.assignment === null);

    return matchesSearch && matchesPriority && matchesStatus;
  });

  const pageInformation: Record<
    Page,
    { title: string; description: string }
  > = {
    overview: {
      title: "Dashboard",
      description: "Monitor your team's workload and incoming requests."
    },
    requests: {
      title: "Request Management",
      description: "Create, track, filter and manage incoming requests."
    },
    team: {
      title: "Team Management",
      description: "Manage employees, skills and workload capacity."
    }
  };

  function TeamWorkload() {
    return (
      <section className="panel">
        <div className="section-heading">
          <div>
            <h2>Team workload</h2>
            <p>Current employee capacity and allocation.</p>
          </div>
          <span className="count-label">
            {agents.length} members
          </span>
        </div>

        <div className="team-grid">
          {agents.map(agent => {
            const percentage = agent.capacityPoints
              ? (agent.usedCapacity / agent.capacityPoints) * 100
              : 0;

            return (
              <div className="agent-card" key={agent.id}>
                <div className="agent-top">
                  <div className="avatar">
                    {agent.name.charAt(0).toUpperCase()}
                  </div>

                  <div className="agent-info">
                    <strong>{agent.name}</strong>
                    <span>{agent.id}</span>
                  </div>

                  <span className="capacity-number">
                    {agent.remainingCapacity}/{agent.capacityPoints}
                  </span>
                </div>

                <div className="skills">
                  {agent.skills.map(skill => (
                    <span key={skill}>{skill}</span>
                  ))}
                </div>

                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${Math.min(percentage, 100)}%`
                    }}
                  />
                </div>

                <div className="capacity-details">
                  <span>{agent.usedCapacity} used</span>
                  <span>{agent.remainingCapacity} remaining</span>
                </div>
              </div>
            );
          })}

          {agents.length === 0 && (
            <div className="empty-state">
              No team members found.
            </div>
          )}
        </div>
      </section>
    );
  }

  function RequestFormFields({
    values,
    setValues
  }: {
    values: RequestForm;
    setValues: (value: RequestForm) => void;
  }) {
    return (
      <>
        <label>
          Request title
          <input
            value={values.title}
            onChange={e =>
              setValues({ ...values, title: e.target.value })
            }
            minLength={3}
            maxLength={120}
            required
            placeholder="Enter request title"
          />
        </label>

        <label>
          Priority
          <select
            value={values.priority}
            onChange={e =>
              setValues({ ...values, priority: e.target.value })
            }
          >
            <option value="1">High - P1</option>
            <option value="2">Medium - P2</option>
            <option value="3">Low - P3</option>
          </select>
        </label>

        <label>
          Required skill
          <select
            value={values.skill}
            onChange={e =>
              setValues({ ...values, skill: e.target.value })
            }
          >
            <option value="api">API</option>
            <option value="ui">UI</option>
            <option value="data">Data</option>
            <option value="security">Security</option>
          </select>
        </label>

        <label>
          Effort points
          <input
            type="number"
            min="1"
            max="5"
            required
            value={values.effortPoints}
            onChange={e =>
              setValues({ ...values, effortPoints: e.target.value })
            }
          />
        </label>
      </>
    );
  }

  function RequestDetails() {
    if (!selectedRequest) return null;

    return (
      <section className="panel form-panel">
        <div className="section-heading">
          <div>
            <h2>Request details</h2>
            <p>{selectedRequest.id}</p>
          </div>

          <button
            type="button"
            className="close-button"
            onClick={closeRequest}
          >
            ×
          </button>
        </div>

        {editing ? (
          <form onSubmit={updateRequest} className="request-form">
           {RequestFormFields({
              values: editForm,
              setValues: setEditForm
            })}

            <div className="detail-actions">
              <button
                type="submit"
                className="primary-button"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save changes"}
              </button>

              <button
                type="button"
                className="close-button"
                onClick={() => setEditing(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="request-details-grid">
              <div>
                <span>Request title</span>
                <strong>{selectedRequest.title}</strong>
              </div>

              <div>
                <span>Priority</span>
                <strong>P{selectedRequest.priority}</strong>
              </div>

              <div>
                <span>Required skill</span>
                <strong>{selectedRequest.skill}</strong>
              </div>

              <div>
                <span>Effort</span>
                <strong>{selectedRequest.effortPoints} points</strong>
              </div>

              <div>
                <span>Assigned to</span>
                <strong>
                  {selectedRequest.assignment?.agentName || "Unassigned"}
                </strong>
              </div>

              <div>
                <span>Status</span>
                <strong>
                  {selectedRequest.assignment ? "Assigned" : "Unassigned"}
                </strong>
              </div>

              <div>
                <span>Created</span>
                <strong>
                  {new Date(selectedRequest.createdAt).toLocaleString()}
                </strong>
              </div>

              {selectedRequest.unassignedReason && (
                <div>
                  <span>Allocation reason</span>
                  <strong>
                    {selectedRequest.unassignedReason.replaceAll("_", " ")}
                  </strong>
                </div>
              )}
            </div>

            <div className="detail-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => setEditing(true)}
              >
                Edit request
              </button>

              <button
                type="button"
                className="close-button"
                onClick={deleteRequest}
                disabled={deleting}
                style={{
                  color: "#b42318",
                  border: "1px solid #f0c4c0",
                  padding: "10px 16px",
                  borderRadius: "8px",
                  cursor: "pointer"
                }}
              >
                {deleting ? "Deleting..." : "Delete request"}
              </button>
            </div>
          </>
        )}
      </section>
    );
  }

  function RequestQueue() {
    return (
      <>
        {selectedRequest && RequestDetails ()}

        <section className="panel">
          <div className="section-heading request-heading">
            <div>
              <h2>Request queue</h2>
              <p>Review and manage all incoming work.</p>
            </div>

            <button
              className="primary-button"
              onClick={runAssignments}
              disabled={running}
            >
              {running ? "Processing..." : "↻ Run assignment"}
            </button>
          </div>

          <div className="filters">
            <input
              type="text"
              placeholder="Search requests..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />

            <select
              value={priorityFilter}
              onChange={e => setPriorityFilter(e.target.value)}
            >
              <option value="all">All priorities</option>
              <option value="1">High priority</option>
              <option value="2">Medium priority</option>
              <option value="3">Low priority</option>
            </select>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="assigned">Assigned</option>
              <option value="unassigned">Unassigned</option>
            </select>
          </div>

          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>REQUEST</th>
                  <th>PRIORITY</th>
                  <th>SKILL</th>
                  <th>EFFORT</th>
                  <th>ASSIGNED TO</th>
                  <th>STATUS</th>
                </tr>
              </thead>

              <tbody>
                {filteredRequests.map(request => (
                  <tr key={request.id}>
                    <td>
                      <button
                        type="button"
                        onClick={() => openRequest(request)}
                        style={{
                          background: "none",
                          border: "none",
                          padding: 0,
                          textAlign: "left",
                          cursor: "pointer",
                          color: "inherit",
                          font: "inherit"
                        }}
                      >
                        <strong>{request.title}</strong>
                        <span className="request-id">{request.id}</span>
                      </button>
                    </td>

                    <td>
                      <span className={`priority p${request.priority}`}>
                        P{request.priority}
                      </span>
                    </td>

                    <td>
                      <span className="skill-label">
                        {request.skill}
                      </span>
                    </td>

                    <td>{request.effortPoints} pts</td>

                    <td>
                      {request.assignment?.agentName || "—"}
                    </td>

                    <td>
                      {request.assignment ? (
                        <span className="status assigned">
                          Assigned
                        </span>
                      ) : (
                        <div>
                          <span className="status pending">
                            Unassigned
                          </span>

                          {request.unassignedReason && (
                            <div className="reason">
                              {request.unassignedReason.replaceAll("_", " ")}
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}

                {filteredRequests.length === 0 && (
                  <tr>
                    <td colSpan={6} className="empty-state">
                      No matching requests found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            Showing {filteredRequests.length} of {requests.length} requests
          </div>
        </section>
      </>
    );
  }

  if (loading) {
    return (
      <main className="loading-screen">
        Loading QuickOps...
      </main>
    );
  }

  return (
    <main className="dashboard">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">Q</div>
          <div>
            <h2>QuickOps</h2>
            <span>Operations Manager</span>
          </div>
        </div>

        <div className="side-label">WORKSPACE</div>

        <a
          className={`nav-link ${activePage === "overview" ? "active" : ""}`}
          href="#overview"
        >
          <span>▦</span>
          Overview
        </a>

        <a
          className={`nav-link ${activePage === "requests" ? "active" : ""}`}
          href="#requests"
        >
          <span>☷</span>
          Requests
        </a>

        <a
          className={`nav-link ${activePage === "team" ? "active" : ""}`}
          href="#team"
        >
          <span>♧</span>
          Team
        </a>

        <div className="sidebar-bottom">
          <div className="online-dot" />
          System operational
        </div>
      </aside>

      <section className="main-content">
        <header className="topbar">
          <div>
            <div className="breadcrumb">
              Workspace /{" "}
              {activePage.charAt(0).toUpperCase() + activePage.slice(1)}
            </div>

            <h1>{pageInformation[activePage].title}</h1>
            <p>{pageInformation[activePage].description}</p>
          </div>

          {activePage !== "team" && (
            <button
              className="primary-button"
              onClick={() => {
                setShowForm(previous => !previous);
                setMessage("");
                setError("");
                setSelectedRequestId(null);
              }}
            >
              + New Request
            </button>
          )}
        </header>

        {message && (
          <div className="notice success">{message}</div>
        )}

        {error && (
          <div className="notice error">{error}</div>
        )}

        {showForm && (
          <section className="panel form-panel">
            <div className="section-heading">
              <div>
                <h2>Create request</h2>
                <p>Add a new job to the request queue.</p>
              </div>

              <button
                className="close-button"
                onClick={() => setShowForm(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={createRequest} className="request-form">
             {RequestFormFields({
                values: form,
                setValues: setForm
              })}

              <button className="primary-button" disabled={saving}>
                {saving ? "Creating..." : "Create request"}
              </button>
            </form>
          </section>
        )}

        {activePage === "overview" && (
          <>
            <section className="stats-grid">
              <div className="stat-card">
                <span>Total requests</span>
                <strong>{requests.length}</strong>
                <small>All incoming jobs</small>
              </div>

              <div className="stat-card">
                <span>Assigned</span>
                <strong className="green-text">{assignedCount}</strong>
                <small>Successfully allocated</small>
              </div>

              <div className="stat-card">
                <span>Unassigned</span>
                <strong className="orange-text">{pendingCount}</strong>
                <small>Awaiting allocation</small>
              </div>

              <div className="stat-card">
                <span>Team members</span>
                <strong>{agents.length}</strong>
                <small>Available employees</small>
              </div>
            </section>

            {TeamWorkload ()}
            {RequestQueue ()}
          </>
        )}

        {activePage === "requests" && RequestQueue ()}

        {activePage === "team" && TeamWorkload ()}

        <footer className="footer">
          QuickOps · Operations Management System
        </footer>
      </section>
    </main>
  );
}
