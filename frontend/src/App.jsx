
import { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard,
  Users,
  Building2,
  Server,
  Workflow,
  ShieldCheck,
  Activity,
  Settings,
  Search,
  Cloud,
  CheckCircle2,
  Clock3,
  ArrowUpRight,
  MoreHorizontal,
  Container,
  Database,
  Cpu,
  Lock,
  LogOut,
  Eye,
  EyeOff,
  Mail,
  KeyRound,
  Menu,
  RefreshCw,
  UserRound,
  HardDrive,
  Network,
  AlertCircle,
  X,
  Plus,
  Save,
  Pencil,
  Trash2,
} from "lucide-react";
import "./App.css";
import ClientInfrastructure from "./ClientInfrastructure";

const navigation = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Client Management", icon: Building2 },
  { name: "Administration", icon: Building2 },
  { name: "Infrastructure", icon: Server },
  { name: "Security Center", icon: ShieldCheck },
  { name: "Deployments", icon: Workflow },
  { name: "Monitoring", icon: Activity },
];

const descriptions = {
  Overview: "Your cloud infrastructure, security and operations at a glance.",
  "Client Management": "Manage client companies and their business information.",
  Administration: "Application administration and service information.",
  Infrastructure: "Manage and monitor your infrastructure resources.",
  "Security Center": "Review application security controls and assessment status.",
  Deployments: "Track the application components and deployment environment.",
  Monitoring: "Observe Docker containers and system resource usage.",
  Settings: "Manage your workspace preferences and account session.",
};

const initialDockerMetrics = {
  count: null,
  runningCount: null,
  healthyCount: null,
  stoppedCount: null,
  updatedAt: null,
  containers: [],
  system: null,
  alerts: [],
  alertHistory: [],
  status: "Checking",
};

const emptyClientForm = {
  company_name: "",
  contact_name: "",
  email: "",
  industry: "",
  phone: "",
  address: "",
};

async function readJsonResponse(response) {
  const text = await response.text();

  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error(text || "The server returned an invalid response.");
  }
}

async function getFreshCsrfToken() {
  const response = await fetch("/api/auth/csrf", {
    method: "GET",
    credentials: "same-origin",
  });

  if (!response.ok) {
    throw new Error("Unable to initialize a secure request.");
  }

  const data = await readJsonResponse(response);
  const token = data.csrf_token || "";

  if (!token) {
    throw new Error("Security token is missing.");
  }

  return token;
}

function App() {
  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [csrfToken, setCsrfToken] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const [activePage, setActivePage] = useState("Overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [logoutLoading, setLogoutLoading] = useState(false);

  const [apiStatus, setApiStatus] = useState({
    status: "Checking",
    database: "Checking",
    message: "Checking backend connection",
    responseTimeMs: null,
  });

  const [dockerMetrics, setDockerMetrics] = useState(initialDockerMetrics);

  const [pipelineRun, setPipelineRun] = useState(null);
  const [pipelineRuns, setPipelineRuns] = useState([]);
  const [pipelineStatus, setPipelineStatus] = useState("loading");
  const [pipelineError, setPipelineError] = useState("");
  const [securitySummary, setSecuritySummary] = useState(null);
  const [securitySummaryStatus, setSecuritySummaryStatus] = useState("loading");
  const [securitySummaryError, setSecuritySummaryError] = useState("");

  const [staff, setStaff] = useState([]);
  const [staffStatus, setStaffStatus] = useState("Not loaded");
  const [clientSearch, setClientSearch] = useState("");
  const [clientStatusFilter, setClientStatusFilter] = useState("All");
  const [clientIndustryFilter, setClientIndustryFilter] = useState("All");

  const [showAddClientForm, setShowAddClientForm] = useState(false);
  const [clientForm, setClientForm] = useState(emptyClientForm);
  const [clientSaving, setClientSaving] = useState(false);
  const [clientError, setClientError] = useState("");
  const [clientSuccess, setClientSuccess] = useState("");

  // EDIT CLIENT
  const [editingClient, setEditingClient] = useState(null);
  const [clientUpdating, setClientUpdating] = useState(false);
  const [clientDeleting, setClientDeleting] = useState(false);

  // ------------------------------------------------
  // CSRF TOKEN + EXISTING SESSION
  // ------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    const initializeAuthentication = async () => {
      try {
        const token = await getFreshCsrfToken();

        if (cancelled) return;
        setCsrfToken(token);

        const sessionResponse = await fetch("/api/auth/session", {
          method: "GET",
          credentials: "same-origin",
        });

        if (!sessionResponse.ok) {
          throw new Error("Unable to verify session.");
        }

        const sessionData = await readJsonResponse(sessionResponse);

        if (cancelled) return;

        setAuthenticated(Boolean(sessionData.authenticated));
        setUser(sessionData.user || null);
      } catch {
        if (!cancelled) {
          setAuthenticated(false);
          setUser(null);
        }
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    };

    initializeAuthentication();

    return () => {
      cancelled = true;
    };
  }, []);

  // ------------------------------------------------
  // LOGIN
  // ------------------------------------------------

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoginError("");

    if (!email.trim() || !password) {
      setLoginError("Please enter your email address and password.");
      return;
    }

    setLoginLoading(true);

    try {
      const activeToken = await getFreshCsrfToken();
      setCsrfToken(activeToken);

      const response = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": activeToken,
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await readJsonResponse(response);

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Invalid email or password.");
      }

      const refreshedToken = await getFreshCsrfToken();

      setCsrfToken(refreshedToken);
      setAuthenticated(true);
      setUser(data.user || { email: email.trim() });
      setPassword("");
      setLoginError("");
      setActivePage("Overview");
    } catch (error) {
      setLoginError(error.message || "Login failed. Please try again.");
    } finally {
      setLoginLoading(false);
    }
  };

  // ------------------------------------------------
  // LOGOUT
  // ------------------------------------------------

  const handleLogout = async () => {
    setLogoutLoading(true);

    try {
      const activeToken = await getFreshCsrfToken();

      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": activeToken,
        },
        body: JSON.stringify({}),
      });

      if (!response.ok) {
        const data = await readJsonResponse(response);
        throw new Error(data.message || "Unable to end the session.");
      }

      setAuthenticated(false);
      setUser(null);
      setPassword("");
      setEmail("");
      setCsrfToken("");
      setActivePage("Overview");
      setStaff([]);
      setStaffStatus("Not loaded");
      setShowAddClientForm(false);
      setClientForm(emptyClientForm);
      setClientError("");
      setClientSuccess("");
      setEditingClient(null);
    } catch (error) {
      window.alert(error.message || "Logout failed.");
    } finally {
      setLogoutLoading(false);
    }
  };

  // ------------------------------------------------
  // BACKEND HEALTH
  // ------------------------------------------------

  useEffect(() => {
    if (!authenticated) return;

    let cancelled = false;

    const checkHealth = async () => {
      const startedAt = performance.now();

      try {
        const response = await fetch("/api/health", {
          credentials: "same-origin",
        });

        if (!response.ok) throw new Error("Backend unavailable");

        const data = await readJsonResponse(response);
        const responseTimeMs = Math.round(performance.now() - startedAt);

        if (cancelled) return;

        setApiStatus({
          status: data.status || "Unknown",
          responseTimeMs,
          database: data.database || "Unknown",
          message:
            data.status === "healthy"
              ? "Backend operational"
              : "Backend needs attention",
        });
      } catch {
        if (!cancelled) {
          setApiStatus({
            status: "Unavailable",
            database: "Unknown",
            message: "Cannot connect to Flask API",
            responseTimeMs: Math.round(performance.now() - startedAt),
          });
        }
      }
    };

    checkHealth();
    const interval = setInterval(checkHealth, 10000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [authenticated]);

  // ------------------------------------------------
  // DOCKER METRICS
  // ------------------------------------------------

  useEffect(() => {
    if (!authenticated) return;

    let cancelled = false;

    const fetchDockerMetrics = async () => {
      try {
        const response = await fetch("/api/docker/containers", {
          credentials: "same-origin",
        });

        if (!response.ok) throw new Error("Docker metrics unavailable");

        const data = await readJsonResponse(response);

        if (cancelled) return;

        setDockerMetrics({
          count: data.count ?? 0,
          runningCount: data.runningCount ?? 0,
          healthyCount: data.healthyCount ?? 0,
          stoppedCount: data.stoppedCount ?? 0,
          updatedAt: data.updatedAt ?? null,
          containers: Array.isArray(data.containers) ? data.containers : [],
          system: data.system ?? null,
          alerts: Array.isArray(data.alerts) ? data.alerts : [],
          alertHistory: Array.isArray(data.alertHistory) ? data.alertHistory : [],
          status: "Connected",
        });
      } catch {
        if (!cancelled) {
          setDockerMetrics({
            ...initialDockerMetrics,
            status: "Unavailable",
          });
        }
      }
    };

    fetchDockerMetrics();
    const interval = setInterval(fetchDockerMetrics, 10000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [authenticated]);

  // ------------------------------------------------
  // GITHUB ACTIONS - LATEST CI/CD PIPELINE
  // ------------------------------------------------

  useEffect(() => {
    if (!authenticated) return;

    let cancelled = false;

    const fetchLatestPipeline = async () => {
      try {
        const response = await fetch(
          "https://api.github.com/repos/belhaibasanaa/nexora-infrastructure-cloud-security/actions/runs?per_page=10",
          {
            headers: {
              Accept: "application/vnd.github+json",
            },
          }
        );

        if (!response.ok) {
          throw new Error("Unable to retrieve GitHub Actions status.");
        }

        const data = await response.json();
        const runs = Array.isArray(data.workflow_runs)
          ? data.workflow_runs
          : [];
        const latestRun = runs[0];

        if (cancelled) return;

        setPipelineRuns(runs);

        if (!latestRun) {
          setPipelineRun(null);
          setPipelineStatus("no_runs");
          setPipelineError("");
          return;
        }

        setPipelineRun(latestRun);
        setPipelineStatus("available");
        setPipelineError("");
      } catch (error) {
        if (!cancelled) {
          setPipelineStatus("unavailable");
          setPipelineError(
            error.message || "GitHub Actions is temporarily unavailable."
          );
        }
      }
    };

    fetchLatestPipeline();

    const interval = setInterval(fetchLatestPipeline, 60000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [authenticated]);

  // ------------------------------------------------
  // SECURITY CENTER - LATEST SECURITY SCAN SUMMARY
  // ------------------------------------------------

  useEffect(() => {
    if (!authenticated) return;

    let cancelled = false;

    const fetchSecuritySummary = async () => {
      try {
        const response = await fetch(
          "https://raw.githubusercontent.com/belhaibasanaa/nexora-infrastructure-cloud-security/main/security-summary/latest.json",
          { cache: "no-store" }
        );

        if (!response.ok) {
          throw new Error("Unable to retrieve the security scan summary.");
        }

        const data = await response.json();

        if (
          !data.scans ||
          !data.scans.bandit ||
          !data.scans.trivy ||
          !data.scans.gitleaks
        ) {
          throw new Error("Security summary format is invalid.");
        }

        if (cancelled) return;

        setSecuritySummary(data);
        setSecuritySummaryStatus("available");
        setSecuritySummaryError("");
      } catch (error) {
        if (!cancelled) {
          setSecuritySummaryStatus("unavailable");
          setSecuritySummaryError(
            error.message || "Security summary is temporarily unavailable."
          );
        }
      }
    };

    fetchSecuritySummary();

    const interval = setInterval(fetchSecuritySummary, 60000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [authenticated]);

  // ------------------------------------------------
  // CLIENT MANAGEMENT - LOAD CLIENTS
  // ------------------------------------------------

  useEffect(() => {
    if (!authenticated || activePage !== "Client Management") return;

    let cancelled = false;

    const fetchClients = async () => {
      setStaffStatus("Loading");

      try {
        const response = await fetch("/api/clients", {
          credentials: "same-origin",
        });

        if (!response.ok) {
          throw new Error("Unable to load client companies.");
        }

        const data = await readJsonResponse(response);

        if (cancelled) return;

        const clients = Array.isArray(data)
          ? data
          : Array.isArray(data.clients)
            ? data.clients
            : [];

        setStaff(clients);
        setStaffStatus("Loaded");
      } catch {
        if (!cancelled) setStaffStatus("Unavailable");
      }
    };

    fetchClients();

    return () => {
      cancelled = true;
    };
  }, [authenticated, activePage]);

  // ------------------------------------------------
  // CLIENT MANAGEMENT - ADD CLIENT
  // ------------------------------------------------

  const handleClientFormChange = (event) => {
    const { name, value } = event.target;

    setClientForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleAddClient = async (event) => {
    event.preventDefault();

    setClientError("");
    setClientSuccess("");

    const companyName = clientForm.company_name.trim();
    const contactName = clientForm.contact_name.trim();
    const clientEmail = clientForm.email.trim();

    if (!companyName || !contactName || !clientEmail) {
      setClientError(
        "Company name, contact person and email address are required."
      );
      return;
    }

    setClientSaving(true);

    try {
      const activeToken = await getFreshCsrfToken();
      setCsrfToken(activeToken);

      const response = await fetch("/api/clients", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": activeToken,
        },
        body: JSON.stringify({
          company_name: companyName,
          contact_name: contactName,
          email: clientEmail,
          industry: clientForm.industry.trim(),
          phone: clientForm.phone.trim(),
          address: clientForm.address.trim(),
        }),
      });

      const data = await readJsonResponse(response);

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message ||
            data.error ||
            "Unable to register this client company."
        );
      }

      const newClient = data.client || data;

      if (newClient && newClient.id) {
        setStaff((previous) => {
          const exists = previous.some(
            (client) => String(client.id) === String(newClient.id)
          );

          return exists ? previous : [newClient, ...previous];
        });
      } else {
        const refreshResponse = await fetch("/api/clients", {
          credentials: "same-origin",
        });

        if (refreshResponse.ok) {
          const refreshedData = await readJsonResponse(refreshResponse);
          setStaff(
            Array.isArray(refreshedData)
              ? refreshedData
              : refreshedData.clients || []
          );
        }
      }

      setStaffStatus("Loaded");
      setClientForm(emptyClientForm);
      setShowAddClientForm(false);
      setClientSuccess(`${companyName} was registered successfully.`);
    } catch (error) {
      setClientError(
        error.message || "An error occurred while registering the company."
      );
    } finally {
      setClientSaving(false);
    }
  };

  // ------------------------------------------------
  // CLIENT MANAGEMENT - EDIT CLIENT
  // ------------------------------------------------

  const handleEditClient = (company) => {
    setClientError("");
    setClientSuccess("");

    setEditingClient({
      id: company.id,
      company_name: company.company_name || "",
      contact_name: company.contact_name || "",
      email: company.email || "",
      industry: company.industry || "",
      phone: company.phone || "",
      address: company.address || "",
      status: company.status || "Active",
    });
  };

  const handleEditFormChange = (event) => {
    const { name, value } = event.target;

    setEditingClient((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleUpdateClient = async (event) => {
    event.preventDefault();

    if (!editingClient) return;

    setClientError("");
    setClientSuccess("");

    const companyName = editingClient.company_name.trim();
    const contactName = editingClient.contact_name.trim();
    const clientEmail = editingClient.email.trim();

    if (!companyName || !contactName || !clientEmail) {
      setClientError(
        "Company name, contact person and email address are required."
      );
      return;
    }

    setClientUpdating(true);

    try {
      const activeToken = await getFreshCsrfToken();
      setCsrfToken(activeToken);

      const response = await fetch(
        `/api/clients/${editingClient.id}`,
        {
          method: "PATCH",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": activeToken,
          },
          body: JSON.stringify({
            company_name: companyName,
            contact_name: contactName,
            email: clientEmail,
            industry: editingClient.industry.trim(),
            phone: editingClient.phone.trim(),
            address: editingClient.address.trim(),
            status: editingClient.status,
          }),
        }
      );

      const data = await readJsonResponse(response);

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message ||
            data.error ||
            "Unable to update this client company."
        );
      }

      const updatedClient = data.client || data;

      setStaff((previous) =>
        previous.map((client) =>
          String(client.id) === String(editingClient.id)
            ? { ...client, ...updatedClient }
            : client
        )
      );

      setClientSuccess(`${companyName} was updated successfully.`);
      setEditingClient(null);
    } catch (error) {
      setClientError(
        error.message || "An error occurred while updating the company."
      );
    } finally {
      setClientUpdating(false);
    }
  };

  // ------------------------------------------------
  // CLIENT MANAGEMENT - DELETE CLIENT
  // ------------------------------------------------

  const handleDeleteClient = async (company) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${company.company_name}"?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    setClientError("");
    setClientSuccess("");
    setClientDeleting(true);

    try {
      const activeToken = await getFreshCsrfToken();
      setCsrfToken(activeToken);

      const response = await fetch(`/api/clients/${company.id}`, {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          "X-CSRFToken": activeToken,
        },
      });

      const data = await readJsonResponse(response);

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message ||
            data.error ||
            "Unable to delete this client company."
        );
      }

      setStaff((previous) =>
        previous.filter(
          (client) => String(client.id) !== String(company.id)
        )
      );

      setClientSuccess(
        `${company.company_name} was deleted successfully.`
      );
    } catch (error) {
      setClientError(
        error.message || "An error occurred while deleting the company."
      );
    } finally {
      setClientDeleting(false);
    }
  };

  // ------------------------------------------------
  // DERIVED DATA
  // ------------------------------------------------

  const backendHealthy = apiStatus.status === "healthy";
  const databaseConnected = apiStatus.database === "connected";

  const clientIndustries = useMemo(
    () =>
      [
        ...new Set(
          staff.map((company) => company.industry).filter(Boolean)
        ),
      ].sort(),
    [staff]
  );

  const filteredStaff = useMemo(() => {
    const query = clientSearch.trim().toLowerCase();

    return staff.filter((company) => {
      const matchesSearch =
        !query ||
        [
          company.company_name,
          company.industry,
          company.contact_name,
          company.email,
          company.phone,
          company.address,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(query);

      const matchesStatus =
        clientStatusFilter === "All" ||
        (company.status || "").toLowerCase() ===
          clientStatusFilter.toLowerCase();

      const matchesIndustry =
        clientIndustryFilter === "All" ||
        company.industry === clientIndustryFilter;

      return matchesSearch && matchesStatus && matchesIndustry;
    });
  }, [staff, clientSearch, clientStatusFilter, clientIndustryFilter]);

  const selectPage = (page) => {
    setActivePage(page);
    setMobileMenuOpen(false);
    setSearchQuery("");
  };

  // ------------------------------------------------
  // AUTHENTICATION LOADING SCREEN
  // ------------------------------------------------

  if (authLoading) {
    return (
      <div className="auth-loading-screen">
        <div className="loading-brand-mark">
          <ShieldCheck size={28} />
        </div>
        <div className="loading-spinner" />
        <p>SECURELY INITIALIZING NEXORA SYSTEMS</p>
      </div>
    );
  }

  // ------------------------------------------------
  // LOGIN SCREEN
  // ------------------------------------------------

  if (!authenticated) {
    return (
      <main className="login-screen">
        <div className="login-background-shape shape-one" />
        <div className="login-background-shape shape-two" />

        <div className="login-content">
          <div className="login-brand">
            <div className="login-brand-icon">
              <ShieldCheck size={30} strokeWidth={2.2} />
            </div>
            <div>
              <h1>NEXORA SYSTEMS</h1>
              <span>IT INFRASTRUCTURE &amp; CLOUD SECURITY</span>
            </div>
          </div>

          <section className="login-card">
            <div className="login-card-heading">
              <span className="login-eyebrow">SECURE WORKSPACE ACCESS</span>
              <h2>Welcome back</h2>
              <p>Sign in to access your cloud security workspace.</p>
            </div>

            <form onSubmit={handleLogin} className="login-form">
              <label htmlFor="login-email">Email address</label>
              <div className="login-input-wrap">
                <Mail size={18} />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  placeholder="admin@nexora.local"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>

              <label htmlFor="login-password">Password</label>
              <div className="login-input-wrap">
                <KeyRound size={18} />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              {loginError && (
                <div className="login-error">
                  <AlertCircle size={17} />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                className="login-submit"
                disabled={loginLoading}
              >
                {loginLoading ? (
                  <>
                    <span className="button-spinner" />
                    Authenticating...
                  </>
                ) : (
                  <>
                    Sign in to workspace
                    <ArrowUpRight size={18} />
                  </>
                )}
              </button>
            </form>

            <div className="login-security-note">
              <Lock size={15} />
              <span>Protected session Â· Authorized access only</span>
            </div>
          </section>

          <footer className="login-footer">
            Â© 2026 NEXORA SYSTEMS Â· IT INFRASTRUCTURE &amp; CLOUD SECURITY
          </footer>
        </div>
      </main>
    );
  }

  // ------------------------------------------------
  // WORKSPACE
  // ------------------------------------------------

  return (
    <div className="workspace-shell">
      <header className="workspace-header">
        <div className="workspace-header-main">
          <button
            className="mobile-menu-button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation"
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          <button
            className="workspace-brand"
            onClick={() => selectPage("Overview")}
          >
            <span className="workspace-brand-icon">
              <ShieldCheck size={23} />
            </span>
            <span className="workspace-brand-text">
              <strong>NEXORA SYSTEMS</strong>
              <small>IT INFRASTRUCTURE &amp; CLOUD SECURITY</small>
            </span>
          </button>

          <div className="workspace-header-right">
            <div className="header-environment">
              <span className="environment-dot" />
              LOCAL ENVIRONMENT
            </div>

            <div className="header-user">
              <div className="header-user-avatar">
                <UserRound size={17} />
              </div>
              <div className="header-user-details">
                <strong>{user?.email || "Administrator"}</strong>
                <span>Authenticated session</span>
              </div>
            </div>

            <button
              className="logout-button"
              onClick={handleLogout}
              disabled={logoutLoading}
              title="Sign out"
            >
              <LogOut size={17} />
              <span>{logoutLoading ? "Signing out..." : "Logout"}</span>
            </button>
          </div>
        </div>

        <nav className={`top-navigation ${mobileMenuOpen ? "nav-open" : ""}`}>
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                className={`top-nav-item ${
                  activePage === item.name ? "active" : ""
                }`}
                onClick={() => selectPage(item.name)}
              >
                <Icon size={17} />
                <span>{item.name}</span>
              </button>
            );
          })}

          <button
            className={`top-nav-item settings-nav ${
              activePage === "Settings" ? "active" : ""
            }`}
            onClick={() => selectPage("Settings")}
          >
            <Settings size={17} />
            <span>Settings</span>
          </button>
        </nav>
      </header>

      <main className="workspace-main">
        <div className="workspace-toolbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-slash">/</span>
            <strong>{activePage}</strong>
          </div>

          <div className="toolbar-actions">
            <div className="workspace-search">
              <Search size={16} />
              <input
                type="search"
                placeholder="Search..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <div className="secure-indicator">
              <span />
              Secure session
            </div>
          </div>
        </div>

        <div className="page-container">
          <section className="page-heading">
            <div>
              <div className="page-eyebrow">
                <span className="eyebrow-dot" />
                NEXORA SYSTEMS Â· CLOUD SECURITY OPERATIONS
              </div>
              <h1>{activePage}</h1>
              <p>{descriptions[activePage]}</p>
            </div>

            <div className="page-heading-status">
              <span className="heading-status-icon">
                <Clock3 size={16} />
              </span>
              <span>Live environment</span>
            </div>
          </section>

          {/* OVERVIEW */}
          {activePage === "Overview" && (
            <>
              <section className="overview-banner">
                <div className="banner-content">
                  <span className="banner-label">NEXORA SYSTEMS WORKSPACE</span>
                  <h2>Security operations, simplified.</h2>
                  <p>
                    Manage client services, monitor infrastructure, review
                    security controls and protect cloud operations.
                  </p>
                  <button onClick={() => selectPage("Infrastructure")}>
                    Explore infrastructure
                    <ArrowUpRight size={17} />
                  </button>
                </div>
                <div className="banner-decoration">
                  <div className="banner-orbit orbit-one" />
                  <div className="banner-orbit orbit-two" />
                  <div className="banner-shield">
                    <ShieldCheck size={58} />
                  </div>
                  <span className="banner-spark spark-one" />
                  <span className="banner-spark spark-two" />
                </div>
              </section>

              <section className="stats-grid">
                <StatCard
                  label="Active Containers"
                  value={
                    dockerMetrics.runningCount !== null
                      ? String(dockerMetrics.runningCount).padStart(2, "0")
                      : "--"
                  }
                  detail={
                    dockerMetrics.status === "Connected"
                      ? "Docker metrics connected"
                      : dockerMetrics.status === "Checking"
                        ? "Checking Docker metrics"
                        : "Metrics unavailable"
                  }
                  icon={Container}
                  tone="sky"
                />

                <StatCard
                  label="Infrastructure"
                  value="02"
                  detail="Flask + MySQL services"
                  icon={Server}
                  tone="matcha"
                />

                <StatCard
                  label="Security Assessment"
                  value="Pending"
                  detail="Automated scan not connected"
                  icon={ShieldCheck}
                  tone="yellow"
                />

                <StatCard
                  label="System Health"
                  value={backendHealthy ? "Healthy" : apiStatus.status}
                  detail={apiStatus.message}
                  icon={Activity}
                  tone="red"
                />
              </section>

              <section className="content-grid">
                <InfrastructurePanel
                  backendHealthy={backendHealthy}
                  databaseConnected={databaseConnected}
                  onView={() => selectPage("Infrastructure")}
                />
                <SecurityPanel onView={() => selectPage("Security Center")} />
              </section>

              <section className="content-grid bottom-grid">
                <DeploymentPanel />
                <div className="panel activity-panel">
                  <PanelHeading
                    title="Platform Activity"
                    subtitle="Current project capabilities"
                    icon={Activity}
                  />
                  <ActivityRow
                    tone="matcha-marker"
                    title="Application health endpoint"
                    subtitle="Flask /health endpoint"
                    label="API"
                  />
                  <ActivityRow
                    tone="sky-marker"
                    title="Container monitoring"
                    subtitle="Docker metrics collection"
                    label="Docker"
                  />
                  <ActivityRow
                    tone="yellow-marker"
                    title="Backup procedure"
                    subtitle="Backup script available"
                    label="Backup"
                  />
                </div>
              </section>
            </>
          )}

          {/* CLIENT MANAGEMENT */}
          {activePage === "Client Management" && (
            <section className="panel staff-panel">
              <PanelHeading
                title="Client Management"
                subtitle="Companies registered in the NEXORA SYSTEMS client database"
                icon={Building2}
              />

              <div className="client-actions">
                <div>
                  <strong>Company directory</strong>
                  <p>Register and manage client company information.</p>
                </div>

                <button
                  type="button"
                  className="client-add-button"
                  onClick={() => {
                    setShowAddClientForm((previous) => !previous);
                    setClientError("");
                    setClientSuccess("");
                  }}
                >
                  {showAddClientForm ? <X size={17} /> : <Plus size={17} />}
                  {showAddClientForm ? "Close form" : "Add Client"}
                </button>
              </div>

              {clientSuccess && (
                <div className="client-feedback client-feedback-success">
                  <CheckCircle2 size={17} />
                  <span>{clientSuccess}</span>
                  <button
                    type="button"
                    onClick={() => setClientSuccess("")}
                    aria-label="Dismiss success message"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}

              {clientError && !showAddClientForm && !editingClient && (
                <div className="client-feedback client-feedback-error">
                  <AlertCircle size={17} />
                  <span>{clientError}</span>
                  <button
                    type="button"
                    onClick={() => setClientError("")}
                    aria-label="Dismiss error message"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}

              {showAddClientForm && (
                <form className="client-form" onSubmit={handleAddClient}>
                  <div className="client-form-heading">
                    <div className="client-form-icon">
                      <Building2 size={20} />
                    </div>
                    <div>
                      <h3>Register a new company</h3>
                      <p>
                        Enter the company and primary contact information.
                      </p>
                    </div>
                  </div>

                  <div className="client-form-grid">
                    <div className="client-field">
                      <label htmlFor="client-company">Company name *</label>
                      <input
                        id="client-company"
                        name="company_name"
                        value={clientForm.company_name}
                        onChange={handleClientFormChange}
                        placeholder="e.g. OSTREA"
                        maxLength={150}
                        required
                      />
                    </div>

                    <div className="client-field">
                      <label htmlFor="client-contact">Contact person *</label>
                      <input
                        id="client-contact"
                        name="contact_name"
                        value={clientForm.contact_name}
                        onChange={handleClientFormChange}
                        placeholder="Full name"
                        maxLength={100}
                        required
                      />
                    </div>

                    <div className="client-field">
                      <label htmlFor="client-email">Email address *</label>
                      <input
                        id="client-email"
                        name="email"
                        type="email"
                        value={clientForm.email}
                        onChange={handleClientFormChange}
                        placeholder="contact@company.com"
                        maxLength={150}
                        required
                      />
                    </div>

                    <div className="client-field">
                      <label htmlFor="client-industry">Industry</label>
                      <input
                        id="client-industry"
                        name="industry"
                        value={clientForm.industry}
                        onChange={handleClientFormChange}
                        placeholder="e.g. Hospitality"
                        maxLength={100}
                      />
                    </div>

                    <div className="client-field">
                      <label htmlFor="client-phone">Phone number</label>
                      <input
                        id="client-phone"
                        name="phone"
                        type="tel"
                        value={clientForm.phone}
                        onChange={handleClientFormChange}
                        placeholder="+212..."
                        maxLength={30}
                      />
                    </div>

                    <div className="client-field">
                      <label htmlFor="client-address">Address</label>
                      <input
                        id="client-address"
                        name="address"
                        value={clientForm.address}
                        onChange={handleClientFormChange}
                        placeholder="City, Country"
                        maxLength={255}
                      />
                    </div>
                  </div>

                  {clientError && (
                    <div className="client-feedback client-feedback-error">
                      <AlertCircle size={17} />
                      <span>{clientError}</span>
                    </div>
                  )}

                  <div className="client-form-footer">
                    <span>* Required fields</span>
                    <div>
                      <button
                        type="button"
                        className="client-cancel-button"
                        onClick={() => {
                          setShowAddClientForm(false);
                          setClientForm(emptyClientForm);
                          setClientError("");
                        }}
                        disabled={clientSaving}
                      >
                        Cancel
                      </button>

                      <button
                        type="submit"
                        className="client-submit-button"
                        disabled={clientSaving}
                      >
                        {clientSaving ? (
                          <>
                            <span className="button-spinner" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Save size={16} />
                            Save company
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              <div className="staff-summary">
                <div className="staff-summary-icon">
                  <Building2 size={21} />
                </div>
                <div>
                  <strong>
                    {staffStatus === "Loaded" ? staff.length : "--"}
                  </strong>
                  <span>Registered companies</span>
                </div>
                <div className="staff-load-status">
                  {staffStatus === "Loaded" ? (
                    <>
                      <CheckCircle2 size={15} /> Data loaded
                    </>
                  ) : staffStatus === "Loading" ? (
                    <>
                      <RefreshCw size={15} /> Loading companies
                    </>
                  ) : staffStatus === "Unavailable" ? (
                    <>
                      <AlertCircle size={15} /> Unavailable
                    </>
                  ) : (
                    "Waiting"
                  )}
                </div>
              </div>

              {staffStatus === "Loading" && (
                <div className="empty-state">
                  <RefreshCw size={23} />
                  <p>Loading client companies...</p>
                </div>
              )}

              {staffStatus === "Unavailable" && (
                <div className="empty-state error-state">
                  <AlertCircle size={24} />
                  <strong>Unable to load companies</strong>
                  <p>Check the Flask API and database connection.</p>
                </div>
              )}

              {staffStatus === "Loaded" && staff.length === 0 && (
                <div className="empty-state">
                  <Building2 size={25} />
                  <strong>No client companies available</strong>
                  <p>No companies have been registered yet.</p>
                </div>
              )}

              {staffStatus === "Loaded" && staff.length > 0 && (
                <>
                  <div className="client-filter-toolbar">
                    <div className="client-search-box">
                      <Search size={17} />
                      <input
                        type="search"
                        value={clientSearch}
                        onChange={(event) =>
                          setClientSearch(event.target.value)
                        }
                        placeholder="Search companies, contacts, emails..."
                        aria-label="Search client companies"
                      />
                      {clientSearch && (
                        <button
                          type="button"
                          onClick={() => setClientSearch("")}
                          aria-label="Clear client search"
                        >
                          <X size={15} />
                        </button>
                      )}
                    </div>

                    <select
                      value={clientStatusFilter}
                      onChange={(event) =>
                        setClientStatusFilter(event.target.value)
                      }
                      aria-label="Filter clients by status"
                    >
                      <option value="All">All statuses</option>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>

                    <select
                      value={clientIndustryFilter}
                      onChange={(event) =>
                        setClientIndustryFilter(event.target.value)
                      }
                      aria-label="Filter clients by industry"
                    >
                      <option value="All">All industries</option>
                      {clientIndustries.map((industry) => (
                        <option key={industry} value={industry}>
                          {industry}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      className="client-reset-filters"
                      onClick={() => {
                        setClientSearch("");
                        setClientStatusFilter("All");
                        setClientIndustryFilter("All");
                      }}
                    >
                      <RefreshCw size={14} />
                      Reset
                    </button>
                  </div>

                  <div className="client-results-count">
                    Showing <strong>{filteredStaff.length}</strong> of{" "}
                    <strong>{staff.length}</strong> companies
                  </div>

                  <div className="staff-table-wrap">
                    <table className="staff-table">
                      <thead>
                        <tr>
                          <th>COMPANY</th>
                          <th>INDUSTRY</th>
                          <th>CONTACT PERSON</th>
                          <th>EMAIL ADDRESS</th>
                          <th>PHONE</th>
                          <th>STATUS</th>
                          <th>ACTIONS</th>
                        </tr>
                      </thead>

                      <tbody>
                        {filteredStaff.map((company) => (
                          <tr key={company.id}>
                            <td>
                              <div className="staff-name-cell">
                                <span className="staff-avatar">
                                  {(company.company_name || "C")
                                    .charAt(0)
                                    .toUpperCase()}
                                </span>
                                <strong>
                                  {company.company_name || "Unnamed company"}
                                </strong>
                              </div>
                            </td>

                            <td>{company.industry || "Not specified"}</td>
                            <td>{company.contact_name || "Not specified"}</td>
                            <td>{company.email || "Not specified"}</td>
                            <td>{company.phone || "Not specified"}</td>

                            <td>
                              <span className="table-status">
                                <i />
                                {company.status || "Unknown"}
                              </span>
                            </td>

                            <td>
                              <div className="client-row-actions">
                                <button
                                  type="button"
                                  className="client-edit-button"
                                  onClick={() => handleEditClient(company)}
                                  title="Edit client"
                                  aria-label={`Edit ${company.company_name}`}
                                  disabled={clientDeleting || clientUpdating}
                                >
                                  <Pencil size={15} />
                                  Edit
                                </button>

                                <button
                                  type="button"
                                  className="client-delete-button"
                                  onClick={() => handleDeleteClient(company)}
                                  title="Delete client"
                                  aria-label={`Delete ${company.company_name}`}
                                  disabled={clientDeleting || clientUpdating}
                                >
                                  <Trash2 size={15} />
                                  {clientDeleting ? "Deleting..." : "Delete"}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {filteredStaff.length === 0 && (
                      <div className="table-no-results">
                        No companies match your search.
                      </div>
                    )}
                  </div>
                </>
              )}

              <p className="panel-footnote">
                This directory displays company records stored in the
                NEXORA SYSTEMS client database. Contact persons are associated
                with their respective companies and are not separate clients.
              </p>

              {/* EDIT CLIENT MODAL */}
              {editingClient && (
                <div
                  className="client-modal-overlay"
                  onClick={(event) => {
                    if (event.target === event.currentTarget) {
                      setEditingClient(null);
                      setClientError("");
                    }
                  }}
                >
                  <div
                    className="client-modal"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="edit-client-title"
                  >
                    <div className="client-modal-header">
                      <div>
                        <div className="client-form-icon">
                          <Pencil size={20} />
                        </div>
                        <div>
                          <h3 id="edit-client-title">Edit Client</h3>
                          <p>Update company information and contact details.</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="client-modal-close"
                        onClick={() => {
                          setEditingClient(null);
                          setClientError("");
                        }}
                        disabled={clientUpdating}
                        aria-label="Close edit form"
                      >
                        <X size={20} />
                      </button>
                    </div>

                    <form onSubmit={handleUpdateClient}>
                      <div className="client-form-grid">
                        <div className="client-field">
                          <label htmlFor="edit-company">Company name *</label>
                          <input
                            id="edit-company"
                            name="company_name"
                            value={editingClient.company_name}
                            onChange={handleEditFormChange}
                            maxLength={150}
                            required
                          />
                        </div>

                        <div className="client-field">
                          <label htmlFor="edit-contact">Contact person *</label>
                          <input
                            id="edit-contact"
                            name="contact_name"
                            value={editingClient.contact_name}
                            onChange={handleEditFormChange}
                            maxLength={100}
                            required
                          />
                        </div>

                        <div className="client-field">
                          <label htmlFor="edit-email">Email address *</label>
                          <input
                            id="edit-email"
                            name="email"
                            type="email"
                            value={editingClient.email}
                            onChange={handleEditFormChange}
                            maxLength={150}
                            required
                          />
                        </div>

                        <div className="client-field">
                          <label htmlFor="edit-industry">Industry</label>
                          <input
                            id="edit-industry"
                            name="industry"
                            value={editingClient.industry}
                            onChange={handleEditFormChange}
                            maxLength={100}
                          />
                        </div>

                        <div className="client-field">
                          <label htmlFor="edit-phone">Phone number</label>
                          <input
                            id="edit-phone"
                            name="phone"
                            type="tel"
                            value={editingClient.phone}
                            onChange={handleEditFormChange}
                            maxLength={30}
                          />
                        </div>

                        <div className="client-field">
                          <label htmlFor="edit-address">Address</label>
                          <input
                            id="edit-address"
                            name="address"
                            value={editingClient.address}
                            onChange={handleEditFormChange}
                            maxLength={255}
                          />
                        </div>

                        <div className="client-field">
                          <label htmlFor="edit-status">Company status</label>
                          <select
                            id="edit-status"
                            name="status"
                            value={editingClient.status}
                            onChange={handleEditFormChange}
                          >
                            <option value="Active">Active</option>
                            <option value="Inactive">Inactive</option>
                          </select>
                        </div>
                      </div>

                      {clientError && (
                        <div className="client-feedback client-feedback-error">
                          <AlertCircle size={17} />
                          <span>{clientError}</span>
                        </div>
                      )}

                      <div className="client-form-footer">
                        <span>* Required fields</span>
                        <div>
                          <button
                            type="button"
                            className="client-cancel-button"
                            onClick={() => {
                              setEditingClient(null);
                              setClientError("");
                            }}
                            disabled={clientUpdating}
                          >
                            Cancel
                          </button>

                          <button
                            type="submit"
                            className="client-submit-button"
                            disabled={clientUpdating}
                          >
                            {clientUpdating ? (
                              <>
                                <span className="button-spinner" />
                                Updating...
                              </>
                            ) : (
                              <>
                                <Save size={16} />
                                Save changes
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ADMINISTRATION */}
          {activePage === "Administration" && (
            <section className="content-grid">
              <div className="panel">
                <PanelHeading
                  title="Administration"
                  subtitle="Application administration overview"
                  icon={Building2}
                />
                <div className="admin-profile">
                  <div className="admin-profile-avatar">
                    <UserRound size={25} />
                  </div>
                  <div>
                    <strong>{user?.email || "Administrator"}</strong>
                    <span>Authenticated application account</span>
                  </div>
                  <span className="admin-active-tag">Active session</span>
                </div>
                <div className="admin-info-row">
                  <span>Authentication</span>
                  <strong>Flask session</strong>
                </div>
                <div className="admin-info-row">
                  <span>Password storage</span>
                  <strong>Werkzeug hash</strong>
                </div>
                <div className="admin-info-row">
                  <span>Database</span>
                  <strong>{databaseConnected ? "Connected" : "Unavailable"}</strong>
                </div>
              </div>

              <div className="panel">
                <PanelHeading
                  title="Service status"
                  subtitle="Application dependencies"
                  icon={Activity}
                />
                <ResourceRow
                  icon={ShieldCheck}
                  title="Authentication service"
                  subtitle="Login and session validation"
                  status="Available"
                  tone="matcha"
                />
                <ResourceRow
                  icon={Database}
                  title="MySQL"
                  subtitle="Application database"
                  status={databaseConnected ? "Connected" : "Unavailable"}
                  tone="sky"
                />
                <ResourceRow
                  icon={Server}
                  title="Flask API"
                  subtitle="Backend service"
                  status={backendHealthy ? "Online" : "Unavailable"}
                  tone="red"
                />
              </div>
            </section>
          )}

          {/* INFRASTRUCTURE */}
          {activePage === "Infrastructure" && (
            <>
              <section className="stats-grid">
                <StatCard
                  label="Running Containers"
                  value={String(dockerMetrics.runningCount ?? "--").padStart(2, "0")}
                  detail="Docker Engine metrics"
                  icon={Container}
                  tone="sky"
                />
                <StatCard
                  label="Backend API"
                  value={backendHealthy ? "Online" : "Offline"}
                  detail={apiStatus.message}
                  icon={Server}
                  tone="matcha"
                />
                <StatCard
                  label="Database"
                  value={databaseConnected ? "Connected" : "Offline"}
                  detail="MySQL service"
                  icon={Database}
                  tone="yellow"
                />
              </section>

              <section className="content-grid">
                <InfrastructurePanel
                  backendHealthy={backendHealthy}
                  databaseConnected={databaseConnected}
                  onView={() => selectPage("Monitoring")}
                />
                <div className="panel">
                  <PanelHeading
                    title="Infrastructure Summary"
                    subtitle="Application components"
                    icon={Network}
                  />
                  <ResourceRow
                    icon={Cpu}
                    title="Flask Application"
                    subtitle="security-flask Â· Port 5000"
                    status={backendHealthy ? "Online" : "Unavailable"}
                    tone="sky"
                  />
                  <ResourceRow
                    icon={Database}
                    title="MySQL Database"
                    subtitle="security-mysql Â· Port 3306"
                    status={databaseConnected ? "Connected" : "Unavailable"}
                    tone="matcha"
                  />
                  <ResourceRow
                    icon={Cloud}
                    title="React Frontend"
                    subtitle="Vite development server Â· Port 5173"
                    status="Development"
                    tone="yellow"
                  />
                </div>
              </section>

              <ClientInfrastructure />
            </>
          )}

          {/* SECURITY CENTER */}
          {activePage === "Security Center" && (
            <section className="content-grid">
              <SecurityPanel
                pipelineRun={pipelineRun}
                pipelineStatus={pipelineStatus}
              />
              <div className="panel">
                <PanelHeading
                  title="Security Assessment"
                  subtitle="Automated scanning status"
                  icon={ShieldCheck}
                />
                <div className="assessment-status">
                  <div className="assessment-status-icon">
                    {pipelineRun?.status === "in_progress" ? (
                      <Clock3 size={24} />
                    ) : pipelineRun?.conclusion === "success" ? (
                      <CheckCircle2 size={24} />
                    ) : pipelineRun?.conclusion === "failure" ? (
                      <AlertCircle size={24} />
                    ) : (
                      <ShieldCheck size={24} />
                    )}
                  </div>

                  <div>
                    <strong>
                      {!pipelineRun
                        ? pipelineStatus === "loading"
                          ? "Loading latest pipeline..."
                          : pipelineStatus === "no_runs"
                            ? "No pipeline runs yet"
                            : "Pipeline status unavailable"
                        : pipelineRun.status === "in_progress"
                          ? "Pipeline in progress"
                          : `Pipeline ${pipelineRun.conclusion || pipelineRun.status}`}
                    </strong>

                    <p>
                      {pipelineRun
                        ? pipelineRun.display_title ||
                          pipelineRun.name ||
                          "NEXORA CI/CD execution"
                        : pipelineError ||
                          "Waiting for the latest GitHub Actions execution."}
                    </p>
                  </div>
                </div>

                {pipelineRun && (
                  <>
                    <div className="admin-info-row">
                      <span>Workflow</span>
                      <strong>{pipelineRun.name || "NEXORA CI/CD"}</strong>
                    </div>

                    <div className="admin-info-row">
                      <span>Branch</span>
                      <strong>{pipelineRun.head_branch || "Unknown"}</strong>
                    </div>

                    <div className="admin-info-row">
                      <span>Commit</span>
                      <strong>{pipelineRun.head_sha?.slice(0, 7) || "Unknown"}</strong>
                    </div>

                    <div className="admin-info-row">
                      <span>Last execution</span>
                      <strong>
                        {pipelineRun.updated_at
                          ? new Date(pipelineRun.updated_at).toLocaleString()
                          : "Unknown"}
                      </strong>
                    </div>

                    {pipelineRun.html_url && (
                      <a
                        className="text-link"
                        href={pipelineRun.html_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open GitHub Actions run <ArrowUpRight size={15} />
                      </a>
                    )}
                  </>
                )}

                <div className="admin-info-row">
                  <span>CSRF protection</span>
                  <strong>Configured</strong>
                </div>

                <div className="admin-info-row">
                  <span>Password hashing</span>
                  <strong>Configured</strong>
                </div>

                <div className="admin-info-row">
                  <span>CI/CD workflow</span>
                  <strong>
                    {pipelineRun
                      ? pipelineRun.status === "completed"
                        ? pipelineRun.conclusion || "Completed"
                        : "Running"
                      : pipelineStatus === "loading"
                        ? "Checking"
                        : "Unavailable"}
                  </strong>
                </div>
              </div>
              <div className="panel security-scan-panel">
                <PanelHeading
                  title="Security Scan Results"
                  subtitle="Latest automated analysis from GitHub Actions"
                  icon={ShieldCheck}
                />

                {securitySummaryStatus === "loading" && (
                  <div className="security-scan-message">
                    <Clock3 size={18} />
                    Loading the latest security scan results...
                  </div>
                )}

                {securitySummaryStatus === "unavailable" && (
                  <div className="security-scan-message security-scan-error">
                    <AlertCircle size={18} />
                    <span>
                      {securitySummaryError || "Security scan summary is unavailable."}
                    </span>
                  </div>
                )}

                {securitySummaryStatus === "available" && securitySummary && (
                  <>
                    <div className="security-scan-meta">
                      <span>
                        Branch: <strong>{securitySummary.branch || "Unknown"}</strong>
                      </span>
                      <span>
                        Commit: <strong>{securitySummary.commit?.slice(0, 7) || "Unknown"}</strong>
                      </span>
                      <span>
                        Updated:{" "}
                        <strong>
                          {securitySummary.generated_at
                            ? new Date(securitySummary.generated_at).toLocaleString()
                            : "Unknown"}
                        </strong>
                      </span>
                    </div>

                    <div className="security-scan-grid">
                      <div className="security-scan-card">
                        <div className="security-scan-card-heading">
                          <span>Bandit</span>
                          <span className="security-scan-tag">Python SAST</span>
                        </div>
                        <strong className="security-scan-number">
                          {securitySummary.scans.bandit.total}
                        </strong>
                        <span className="security-scan-caption">Findings detected</span>
                        <div className="security-scan-detail">
                          Medium: {securitySummary.scans.bandit.by_severity.MEDIUM ?? 0}
                          {" Â· "}
                          High: {securitySummary.scans.bandit.by_severity.HIGH ?? 0}
                        </div>
                      </div>

                      <div className="security-scan-card">
                        <div className="security-scan-card-heading">
                          <span>Trivy</span>
                          <span className="security-scan-tag">Container & Config</span>
                        </div>
                        <strong className="security-scan-number">
                          {securitySummary.scans.trivy.total}
                        </strong>
                        <span className="security-scan-caption">Total findings</span>
                        <div className="security-scan-detail">
                          Vulnerabilities: {securitySummary.scans.trivy.vulnerabilities}
                        </div>
                        <div className="security-scan-detail">
                          Misconfigurations: {securitySummary.scans.trivy.misconfigurations}
                        </div>
                        <div className="security-scan-detail">
                          High: {securitySummary.scans.trivy.by_severity.HIGH ?? 0}
                          {" Â· "}
                          Medium: {securitySummary.scans.trivy.by_severity.MEDIUM ?? 0}
                          {" Â· "}
                          Low: {securitySummary.scans.trivy.by_severity.LOW ?? 0}
                        </div>
                      </div>

                      <div className="security-scan-card">
                        <div className="security-scan-card-heading">
                          <span>Gitleaks</span>
                          <span className="security-scan-tag">Secret Detection</span>
                        </div>
                        <strong className="security-scan-number">
                          {securitySummary.scans.gitleaks.findings}
                        </strong>
                        <span className="security-scan-caption">Secrets detected</span>
                        <div className="security-scan-detail">
                          {securitySummary.scans.gitleaks.status === "completed"
                            ? "Scan completed"
                            : "Scan status unavailable"}
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </section>
          )}

          {/* DEPLOYMENTS */}
          {activePage === "Deployments" && (
            <section className="content-grid deployments-grid">
              <DeploymentPanel />

              <div className="panel">
                <PanelHeading
                  title="Deployment Environment"
                  subtitle="Current application setup"
                  icon={Workflow}
                />
                <ActivityRow
                  tone="matcha-marker"
                  title="Flask Backend"
                  subtitle="Docker Compose Â· Port 5000"
                  label="Local"
                />
                <ActivityRow
                  tone="sky-marker"
                  title="MySQL Database"
                  subtitle="Docker Compose Â· Port 3306"
                  label="Local"
                />
                <ActivityRow
                  tone="yellow-marker"
                  title="React Frontend"
                  subtitle="Vite development server Â· Port 5173"
                  label="Local"
                />
                <div className="deployment-notice">
                  <AlertCircle size={17} />
                  <span>
                    CI/CD validates the application and builds the Docker image.
                    Production deployment is not configured yet.
                  </span>
                </div>
              </div>

              <DeploymentHistoryPanel
                pipelineRuns={pipelineRuns}
                pipelineStatus={pipelineStatus}
                pipelineError={pipelineError}
              />
            </section>
          )}

          {/* MONITORING */}
          {activePage === "Monitoring" && (
            <>
              <section className="panel monitoring-health-panel">
                <PanelHeading
                  title="Application Services Health"
                  subtitle="Backend and database connectivity Â· Auto-refresh every 10 seconds"
                  icon={Activity}
                />

                <div className="monitoring-service-grid">
                  <ResourceRow
                    icon={Server}
                    title="Flask Backend API"
                    subtitle={apiStatus.message}
                    status={
                      backendHealthy
                        ? "Healthy"
                        : apiStatus.status === "Checking"
                          ? "Checking"
                          : "Unavailable"
                    }
                    tone="sky"
                  />

                  <ResourceRow
                    icon={Database}
                    title="MySQL Database"
                    subtitle="Application database connectivity"
                    status={
                      databaseConnected
                        ? "Connected"
                        : apiStatus.database === "Checking"
                          ? "Checking"
                          : "Unavailable"
                    }
                    tone="matcha"
                  />
                </div>
              </section>

              {/* SYSTEM RESOURCES */}
              <section className="panel monitoring-panel">
                <PanelHeading
                  title="System Resources"
                  subtitle="Live host resource utilization"
                  icon={Activity}
                />

                <div className="stats-grid monitoring-stats">
                  <StatCard
                    label="CPU Usage"
                    value={`${Number(dockerMetrics.system?.cpuPercent ?? 0).toFixed(1)}%`}
                    detail="Host processor utilization"
                    icon={Activity}
                    tone="sky"
                  />
                  <StatCard
                    label="Memory Usage"
                    value={`${Number(dockerMetrics.system?.memoryPercent ?? 0).toFixed(1)}%`}
                    detail={`${dockerMetrics.system?.memoryUsedGB ?? 0} GB used / ${dockerMetrics.system?.memoryTotalGB ?? 0} GB`}
                    icon={Database}
                    tone="matcha"
                  />
                  <StatCard
                    label="Disk C: Usage"
                    value={`${Number(dockerMetrics.system?.disks?.[0]?.usagePercent ?? 0).toFixed(1)}%`}
                    detail={`${dockerMetrics.system?.disks?.[0]?.freeGB ?? 0} GB free`}
                    icon={Server}
                    tone="yellow"
                  />
                  <StatCard
                    label="API Response"
                    value={
                      apiStatus.responseTimeMs == null
                        ? "--"
                        : `${apiStatus.responseTimeMs} ms`
                    }
                    detail="Flask health endpoint"
                    icon={Clock3}
                    tone="sky"
                  />
                </div>
              </section>

              {/* ACTIVE ALERTS */}
              <section className="panel monitoring-panel">
                <PanelHeading
                  title="Active Alerts"
                  subtitle="Current infrastructure warnings and critical events"
                  icon={AlertCircle}
                  extra={
                    <span className="alert-count">
                      {dockerMetrics.alerts.length} Active
                    </span>
                  }
                />

                {dockerMetrics.alerts.length === 0 ? (
                  <div className="monitoring-empty">
                    <ShieldCheck size={22} />
                    <span>No active alerts. All monitored resources are within thresholds.</span>
                  </div>
                ) : (
                  <div className="monitoring-alert-list">
                    {dockerMetrics.alerts.map((alert, index) => (
                      <div
                        className={`monitoring-alert-item ${
                          alert.severity?.toLowerCase() === "critical"
                            ? "alert-critical"
                            : "alert-warning"
                        }`}
                        key={`${alert.source}-${alert.title}-${index}`}
                      >
                        <div className="monitoring-alert-icon">
                          <AlertCircle size={19} />
                        </div>
                        <div className="monitoring-alert-content">
                          <strong>{alert.title}</strong>
                          <span>{alert.message}</span>
                          <small>{alert.source}</small>
                        </div>
                        <div className="monitoring-alert-meta">
                          <span className="monitoring-severity">
                            {alert.severity}
                          </span>
                          <strong>{alert.value}%</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* ALERT HISTORY */}
              <section className="panel monitoring-panel">
                <PanelHeading
                  title="Alert History"
                  subtitle="Historical events and resolution status"
                  icon={Clock3}
                  extra={
                    <span className="monitoring-history-count">
                      {dockerMetrics.alertHistory.length} Events
                    </span>
                  }
                />

                {dockerMetrics.alertHistory.length === 0 ? (
                  <div className="monitoring-empty">
                    <Clock3 size={22} />
                    <span>No alert history recorded yet.</span>
                  </div>
                ) : (
                  <div className="monitoring-history-list">
                    {dockerMetrics.alertHistory.map((alert, index) => (
                      <div
                        className="monitoring-history-item"
                        key={`${alert.key}-${index}`}
                      >
                        <div className="monitoring-history-main">
                          <strong>{alert.title}</strong>
                          <span>{alert.source} · {alert.severity}</span>
                          <small>
                            First seen:{" "}
                            {alert.firstSeen
                              ? new Date(alert.firstSeen).toLocaleString()
                              : "Unknown"}
                          </small>
                          <small>
                            Last seen:{" "}
                            {alert.lastSeen
                              ? new Date(alert.lastSeen).toLocaleString()
                              : "Unknown"}
                          </small>
                          {alert.resolvedAt && (
                            <small>
                              Resolved: {new Date(alert.resolvedAt).toLocaleString()}
                            </small>
                          )}
                        </div>
                        <span
                          className={`history-status ${
                            alert.status === "Active"
                              ? "history-active"
                              : "history-resolved"
                          }`}
                        >
                          {alert.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="panel monitoring-panel">
              <PanelHeading
                title="Docker Containers Monitoring"
                subtitle="Live resource usage Â· Auto-refresh every 10 seconds"
                icon={Container}
                extra={
                  <span
                    className={`monitoring-connection ${
                      dockerMetrics.status === "Connected" ? "is-connected" : ""
                    }`}
                  >
                    <span />
                    {dockerMetrics.status}
                  </span>
                }
              />

              {dockerMetrics.status === "Checking" && (
                <div className="empty-state">
                  <RefreshCw size={23} />
                  <p>Loading Docker metrics...</p>
                </div>
              )}

              {dockerMetrics.status === "Unavailable" && (
                <div className="empty-state error-state">
                  <AlertCircle size={24} />
                  <strong>Docker metrics unavailable</strong>
                  <p>Check the Docker monitoring service and metrics file.</p>
                </div>
              )}

              {dockerMetrics.status === "Connected" && (
                <>
                  <div className="stats-grid monitoring-stats">
                    <StatCard
                      label="Running"
                      value={String(dockerMetrics.runningCount ?? 0).padStart(2, "0")}
                      detail="Active containers"
                      icon={Container}
                      tone="sky"
                    />
                    <StatCard
                      label="Healthy"
                      value={String(dockerMetrics.healthyCount ?? 0).padStart(2, "0")}
                      detail="Healthy containers"
                      icon={ShieldCheck}
                      tone="matcha"
                    />
                    <StatCard
                      label="Stopped"
                      value={String(dockerMetrics.stoppedCount ?? 0).padStart(2, "0")}
                      detail="Inactive containers"
                      icon={Activity}
                      tone="yellow"
                    />
                  </div>

                  <div className="metrics-updated">
                    <Clock3 size={15} />
                    Last update:{" "}
                    {dockerMetrics.updatedAt
                      ? new Date(dockerMetrics.updatedAt).toLocaleTimeString()
                      : "Not available"}
                  </div>

                  {dockerMetrics.containers.length === 0 ? (
                    <div className="empty-state">
                      <Container size={24} />
                      <p>No container metrics are currently available.</p>
                    </div>
                  ) : (
                    <div className="container-grid">
                      {dockerMetrics.containers.map((container) => (
                        <ContainerCard
                          key={container.id || container.name}
                          container={container}
                        />
                      ))}
                    </div>
                  )}
                </>
              )}
              </section>
            </>
          )}

          {/* SETTINGS */}
          {activePage === "Settings" && (
            <section className="content-grid">
              <div className="panel">
                <PanelHeading
                  title="Account"
                  subtitle="Current authenticated account"
                  icon={UserRound}
                />
                <div className="settings-account">
                  <div className="settings-account-avatar">
                    <UserRound size={25} />
                  </div>
                  <div>
                    <strong>{user?.email || "Administrator"}</strong>
                    <span>Signed in to NEXORA SYSTEMS</span>
                  </div>
                </div>
                <div className="admin-info-row">
                  <span>Session status</span>
                  <strong>Authenticated</strong>
                </div>
                <div className="admin-info-row">
                  <span>Session security</span>
                  <strong>HttpOnly Â· SameSite Lax</strong>
                </div>
                <button
                  className="settings-logout-button"
                  onClick={handleLogout}
                  disabled={logoutLoading}
                >
                  <LogOut size={17} />
                  {logoutLoading ? "Signing out..." : "Sign out"}
                </button>
              </div>

              <div className="panel">
                <PanelHeading
                  title="Workspace information"
                  subtitle="Environment details"
                  icon={Settings}
                />
                <div className="admin-info-row">
                  <span>Platform</span>
                  <strong>NEXORA SYSTEMS</strong>
                </div>
                <div className="admin-info-row">
                  <span>Environment</span>
                  <strong>Local development</strong>
                </div>
                <div className="admin-info-row">
                  <span>Backend</span>
                  <strong>Flask</strong>
                </div>
                <div className="admin-info-row">
                  <span>Frontend</span>
                  <strong>React + Vite</strong>
                </div>
              </div>
            </section>
          )}

          <footer className="workspace-footer">
            <span>Â© 2026 NEXORA SYSTEMS â€” IT Infrastructure &amp; Cloud Security</span>
            <span>
              <i />
              Local development environment
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
}

// --------------------------------------------------
// REUSABLE COMPONENTS
// --------------------------------------------------

function StatCard({ label, value, detail, icon: Icon, tone }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${tone}`}>
        <Icon size={20} />
      </div>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      <div className="stat-detail">{detail}</div>
    </div>
  );
}

function PanelHeading({ title, subtitle, icon: Icon, extra }) {
  return (
    <div className="panel-header">
      <div>
        <h3>{title}</h3>
        <p>{subtitle}</p>
      </div>
      {extra || (
        <div className="panel-heading-icon">
          <Icon size={19} />
        </div>
      )}
    </div>
  );
}

function InfrastructurePanel({
  backendHealthy,
  databaseConnected,
  onView,
}) {
  return (
    <div className="panel infrastructure-panel">
      <PanelHeading
        title="Infrastructure Overview"
        subtitle="Current application architecture"
        icon={Server}
        extra={
          <button className="more-button" aria-label="More infrastructure information">
            <MoreHorizontal size={20} />
          </button>
        }
      />

      <div className="resource-list">
        <ResourceRow
          icon={Cpu}
          title="Flask Application"
          subtitle="security-flask Â· Port 5000"
          status={backendHealthy ? "Online" : "Unavailable"}
          tone="sky"
        />
        <ResourceRow
          icon={Database}
          title="MySQL Database"
          subtitle="security-mysql Â· Port 3306"
          status={databaseConnected ? "Connected" : "Unavailable"}
          tone="matcha"
        />
        <ResourceRow
          icon={Container}
          title="React Frontend"
          subtitle="Vite development server Â· Port 5173"
          status="Development"
          tone="yellow"
        />
      </div>

      <button className="text-link" onClick={onView}>
        View infrastructure <ArrowUpRight size={15} />
      </button>
    </div>
  );
}

function SecurityPanel({
  onView,
  pipelineRun = null,
  pipelineStatus = "not_checked",
}) {
  const statusTitle = pipelineRun
    ? pipelineRun.status === "completed"
      ? `Pipeline ${pipelineRun.conclusion || "completed"}`
      : "Pipeline in progress"
    : pipelineStatus === "loading"
      ? "Checking CI/CD pipeline"
      : pipelineStatus === "unavailable"
        ? "Pipeline unavailable"
        : "No verified pipeline run";

  const statusDescription = pipelineRun
    ? `Latest execution: ${pipelineRun.name || "NEXORA CI/CD"}`
    : "Latest GitHub Actions execution is not available.";

  return (
    <div className="panel security-panel">
      <PanelHeading
        title="Security Overview"
        subtitle="Application security controls and CI/CD"
        icon={ShieldCheck}
      />

      <div className="security-assessment">
        <div className="security-assessment-mark">
          <ShieldCheck size={30} />
        </div>

        <div>
          <strong>{statusTitle}</strong>
          <span>{statusDescription}</span>
        </div>
      </div>

      <div className="security-checks">
        <div>
          <CheckCircle2 size={16} />
          <span>CSRF protection</span>
          <strong>Configured</strong>
        </div>

        <div>
          <CheckCircle2 size={16} />
          <span>Password hashing</span>
          <strong>Configured</strong>
        </div>

        <div>
          <Lock size={16} />
          <span>Container non-root</span>
          <strong>Configured</strong>
        </div>
      </div>

      {pipelineRun?.html_url && (
        <a
          className="text-link"
          href={pipelineRun.html_url}
          target="_blank"
          rel="noopener noreferrer"
        >
          View latest pipeline <ArrowUpRight size={15} />
        </a>
      )}

      {onView && (
        <button className="text-link" onClick={onView}>
          Open Security Center <ArrowUpRight size={15} />
        </button>
      )}
    </div>
  );
}

function DeploymentPanel() {
  return (
    <div className="panel deployment-panel">
      <PanelHeading
        title="Application Components"
        subtitle="Current local environment"
        icon={Workflow}
        extra={
          <span className="deployment-local-tag">
            <span />
            LOCAL
          </span>
        }
      />

      <DeploymentRow
        icon={Workflow}
        title="Flask Backend"
        subtitle="Docker Compose"
        status="Active"
      />
      <DeploymentRow
        icon={Database}
        title="MySQL Database"
        subtitle="Docker Compose"
        status="Service"
      />
      <DeploymentRow
        icon={Cloud}
        title="React Frontend"
        subtitle="Vite development"
        status="Local"
        local
      />
    </div>
  );
}

function DeploymentHistoryPanel({
  pipelineRuns,
  pipelineStatus,
  pipelineError,
}) {
  return (
    <div className="panel deployment-history-panel">
      <PanelHeading
        title="CI/CD Pipeline History"
        subtitle="Recent GitHub Actions workflow executions"
        icon={Workflow}
        extra={
          <a
            className="pipeline-github-link"
            href="https://github.com/belhaibasanaa/nexora-infrastructure-cloud-security/actions"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub Actions <ArrowUpRight size={14} />
          </a>
        }
      />

      {pipelineStatus === "loading" && (
        <div className="empty-state">
          <RefreshCw size={22} />
          <p>Loading GitHub Actions history...</p>
        </div>
      )}

      {pipelineStatus === "unavailable" && (
        <div className="empty-state error-state">
          <AlertCircle size={23} />
          <strong>Pipeline history unavailable</strong>
          <p>{pipelineError || "Unable to retrieve GitHub Actions runs."}</p>
        </div>
      )}

      {pipelineStatus === "no_runs" && (
        <div className="empty-state">
          <Workflow size={23} />
          <strong>No workflow executions found</strong>
          <p>GitHub Actions has not reported any runs yet.</p>
        </div>
      )}

      {pipelineStatus === "available" && pipelineRuns.length > 0 && (
        <div className="pipeline-history-list">
          {pipelineRuns.map((run) => {
            const runState =
              run.status === "completed"
                ? run.conclusion || "completed"
                : run.status || "unknown";

            const stateLabel =
              runState === "success"
                ? "Success"
                : runState === "failure"
                  ? "Failure"
                  : runState === "in_progress"
                    ? "In progress"
                    : runState === "queued"
                      ? "Queued"
                      : runState.charAt(0).toUpperCase() +
                        runState.slice(1).replaceAll("_", " ");

            return (
              <article className="pipeline-history-item" key={run.id}>
                <div className={`pipeline-run-icon pipeline-${runState}`}>
                  {runState === "success" ? (
                    <CheckCircle2 size={18} />
                  ) : runState === "failure" ? (
                    <AlertCircle size={18} />
                  ) : (
                    <Clock3 size={18} />
                  )}
                </div>

                <div className="pipeline-run-details">
                  <strong>
                    {run.name || run.display_title || "NEXORA CI/CD Workflow"}
                  </strong>
                  <span>
                    {run.head_branch || "Unknown branch"} Â·{" "}
                    {run.head_sha?.slice(0, 7) || "Unknown commit"}
                  </span>
                  <time>
                    {run.created_at
                      ? new Date(run.created_at).toLocaleString()
                      : "Date unavailable"}
                  </time>
                </div>

                <div className="pipeline-run-actions">
                  <span className={`pipeline-state pipeline-${runState}`}>
                    {stateLabel}
                  </span>

                  {run.html_url && (
                    <a
                      href={run.html_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Open workflow execution on GitHub"
                      title="Open GitHub run"
                    >
                      <ArrowUpRight size={17} />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <p className="pipeline-history-footnote">
        Automatically refreshed every 60 seconds. These records represent CI/CD
        workflow executions, not production deployment confirmations.
      </p>
    </div>
  );
}

function ResourceRow({ icon: Icon, title, subtitle, status, tone }) {
  return (
    <div className="resource-row">
      <div className={`resource-icon ${tone}`}>
        <Icon size={19} />
      </div>
      <div className="resource-info">
        <strong>{title}</strong>
        <span>{subtitle}</span>
      </div>
      <span className="resource-status">
        <i />
        {status}
      </span>
    </div>
  );
}

function DeploymentRow({ icon: Icon, title, subtitle, status, local }) {
  return (
    <div className="deployment-row">
      <div className="deployment-icon">
        <Icon size={18} />
      </div>
      <div className="deployment-info">
        <strong>{title}</strong>
        <span>{subtitle}</span>
      </div>
      <span className={`deployment-status ${local ? "status-dev" : ""}`}>
        {local ? <Clock3 size={14} /> : <CheckCircle2 size={14} />}
        {status}
      </span>
    </div>
  );
}

function ActivityRow({ tone, title, subtitle, label }) {
  return (
    <div className="activity-item">
      <span className={`activity-marker ${tone}`} />
      <div>
        <strong>{title}</strong>
        <p>{subtitle}</p>
      </div>
      <time>{label}</time>
    </div>
  );
}

function ContainerCard({ container }) {
  return (
    <article className="container-card">
      <div className="container-card-header">
        <div className="container-card-icon">
          <Container size={19} />
        </div>
        <div className="container-card-title">
          <strong>{container.name || "Unnamed container"}</strong>
          <span>{container.image || "Image not available"}</span>
        </div>
        <span className="container-health">
          {container.health || container.status || "Unknown"}
        </span>
      </div>

      <div className="container-metrics">
        <Metric label="CPU Usage" value={container.cpu} icon={Cpu} />
        <Metric label="Memory" value={container.memory} icon={Database} />
        <Metric label="Memory %" value={container.memoryPercent} icon={Activity} />
        <Metric label="Processes" value={container.pids} icon={Users} />
        <Metric label="Network I/O" value={container.networkIO} icon={Network} />
        <Metric label="Block I/O" value={container.blockIO} icon={HardDrive} />
      </div>

      <div className="container-card-footer">
        <span>Container status</span>
        <strong>{container.status || "Unknown"}</strong>
      </div>
    </article>
  );
}

function Metric({ label, value, icon: Icon }) {
  return (
    <div className="metric-item">
      <span className="metric-icon">
        <Icon size={14} />
      </span>
      <div>
        <span>{label}</span>
        <strong>{value ?? "N/A"}</strong>
      </div>
    </div>
  );
}

export default App;




