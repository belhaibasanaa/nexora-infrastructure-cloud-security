
import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Server,
  Database,
  Globe,
  HardDrive,
  Cpu,
  Trash2,
  RefreshCw,
  X,
  Save,
  Building2,
  AlertCircle,
} from "lucide-react";

const emptyForm = {
  client_id: "",
  server_name: "",
  hostname: "",
  server_type: "Application",
  environment: "Development",
  status: "Running",
  cpu_cores: "2",
  memory_gb: "4",
  storage_gb: "50",
  notes: "",
};

async function readResponse(response) {
  const text = await response.text();

  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error("Invalid server response.");
  }
}

async function freshToken() {
  const response = await fetch("/api/auth/csrf", {
    credentials: "same-origin",
  });

  const data = await readResponse(response);

  if (!response.ok || !data.csrf_token) {
    throw new Error("Unable to obtain a security token.");
  }

  return data.csrf_token;
}

export default function ClientInfrastructure() {
  const [clients, setClients] = useState([]);
  const [servers, setServers] = useState([]);
  const [selectedClient, setSelectedClient] = useState("all");
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [clientResponse, serverResponse] = await Promise.all([
        fetch("/api/clients", { credentials: "same-origin" }),
        fetch("/api/client-servers", { credentials: "same-origin" }),
      ]);

      const clientData = await readResponse(clientResponse);
      const serverData = await readResponse(serverResponse);

      if (!clientResponse.ok || !serverResponse.ok) {
        throw new Error("Unable to load client infrastructure.");
      }

      setClients(
        Array.isArray(clientData)
          ? clientData
          : clientData.clients || []
      );

      setServers(
        Array.isArray(serverData) ? serverData : []
      );
    } catch (err) {
      setError(err.message || "Unable to load infrastructure data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const visibleServers = useMemo(() => {
    if (selectedClient === "all") return servers;

    return servers.filter(
      (server) =>
        String(server.client_id) === String(selectedClient)
    );
  }, [servers, selectedClient]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleAdd = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.client_id || !form.server_name.trim()) {
      setError("Choose a client and enter a server name.");
      return;
    }

    setSaving(true);

    try {
      const token = await freshToken();

      const response = await fetch("/api/client-servers", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": token,
        },
        body: JSON.stringify({
          ...form,
          server_name: form.server_name.trim(),
          hostname: form.hostname.trim(),
          notes: form.notes.trim(),
          cpu_cores: Number(form.cpu_cores),
          memory_gb: Number(form.memory_gb),
          storage_gb: Number(form.storage_gb),
        }),
      });

      const data = await readResponse(response);

      if (!response.ok || !data.success) {
        throw new Error(
          data.error ||
          data.message ||
          "Unable to add server."
        );
      }

      setServers((previous) => [
        data.server,
        ...previous,
      ]);

      setForm({
        ...emptyForm,
        client_id: form.client_id,
      });

      setShowForm(false);
      setSuccess("Infrastructure resource added successfully.");
    } catch (err) {
      setError(
        err.message || "Unable to add infrastructure resource."
      );
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (serverId, status) => {
    setError("");
    setSuccess("");

    try {
      const token = await freshToken();

      const response = await fetch(
        `/api/client-servers/${serverId}`,
        {
          method: "PATCH",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": token,
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await readResponse(response);

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "Unable to update server status."
        );
      }

      setServers((previous) =>
        previous.map((server) =>
          server.id === serverId
            ? { ...server, status }
            : server
        )
      );

      setSuccess("Server status updated.");
    } catch (err) {
      setError(
        err.message || "Unable to update server status."
      );
    }
  };

  const deleteServer = async (serverId) => {
    if (!window.confirm("Delete this infrastructure record?")) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const token = await freshToken();

      const response = await fetch(
        `/api/client-servers/${serverId}`,
        {
          method: "DELETE",
          credentials: "same-origin",
          headers: {
            "X-CSRFToken": token,
          },
        }
      );

      const data = await readResponse(response);

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "Unable to delete resource."
        );
      }

      setServers((previous) =>
        previous.filter((server) => server.id !== serverId)
      );

      setSuccess("Infrastructure record deleted.");
    } catch (err) {
      setError(
        err.message || "Unable to delete resource."
      );
    }
  };

  const runningCount = servers.filter(
    (server) => server.status === "Running"
  ).length;

  const productionCount = servers.filter(
    (server) => server.environment === "Production"
  ).length;

  return (
    <section className="client-infrastructure">
      <div className="ci-heading">
        <div>
          <span className="ci-eyebrow">
            RESOURCE MANAGEMENT
          </span>

          <h2>Client Infrastructure</h2>

          <p>
            Manage server inventory, environments and allocated
            resources for each client.
          </p>
        </div>

        <div className="ci-heading-actions">
          <button
            className="ci-secondary-button"
            onClick={loadData}
            type="button"
          >
            <RefreshCw size={15} />
            Refresh
          </button>

          <button
            className="ci-primary-button"
            onClick={() => {
              setError("");
              setSuccess("");
              setShowForm((value) => !value);
            }}
            type="button"
          >
            {showForm ? <X size={16} /> : <Plus size={16} />}
            {showForm ? "Close form" : "Add resource"}
          </button>
        </div>
      </div>

      <div className="ci-notice">
        <AlertCircle size={17} />

        <span>
          Client resource inventory: these are managed records,
          not live dedicated servers. Live Docker metrics remain
          displayed separately above.
        </span>
      </div>

      {error && (
        <div className="ci-message ci-error">
          {error}
        </div>
      )}

      {success && (
        <div className="ci-message ci-success">
          {success}
        </div>
      )}

      <div className="ci-stats">
        <div className="ci-stat">
          <span>Total resources</span>
          <strong>{servers.length}</strong>
          <Server size={19} />
        </div>

        <div className="ci-stat">
          <span>Running records</span>
          <strong>{runningCount}</strong>
          <Globe size={19} />
        </div>

        <div className="ci-stat">
          <span>Production records</span>
          <strong>{productionCount}</strong>
          <Database size={19} />
        </div>
      </div>

      {showForm && (
        <form className="ci-form" onSubmit={handleAdd}>
          <div className="ci-form-heading">
            <div>
              <h3>Register infrastructure resource</h3>
              <p>
                Assign a server record to an existing client company.
              </p>
            </div>
          </div>

          <div className="ci-form-grid">
            <label>
              Client company *
              <select
                name="client_id"
                value={form.client_id}
                onChange={handleChange}
                required
              >
                <option value="">Select a client</option>

                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.company_name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Server name *
              <input
                name="server_name"
                value={form.server_name}
                onChange={handleChange}
                placeholder="e.g. WEB-PROD-01"
                required
                maxLength={120}
              />
            </label>

            <label>
              Hostname / IP
              <input
                name="hostname"
                value={form.hostname}
                onChange={handleChange}
                placeholder="e.g. 192.168.1.10"
                maxLength={150}
              />
            </label>

            <label>
              Server type
              <select
                name="server_type"
                value={form.server_type}
                onChange={handleChange}
              >
                <option>Application</option>
                <option>Web</option>
                <option>Database</option>
                <option>Storage</option>
                <option>Other</option>
              </select>
            </label>

            <label>
              Environment
              <select
                name="environment"
                value={form.environment}
                onChange={handleChange}
              >
                <option>Development</option>
                <option>Testing</option>
                <option>Production</option>
              </select>
            </label>

            <label>
              Status
              <select
                name="status"
                value={form.status}
                onChange={handleChange}
              >
                <option>Running</option>
                <option>Stopped</option>
                <option>Maintenance</option>
              </select>
            </label>

            <label>
              CPU cores
              <input
                type="number"
                name="cpu_cores"
                min="1"
                max="256"
                value={form.cpu_cores}
                onChange={handleChange}
                required
              />
            </label>

            <label>
              Memory (GB)
              <input
                type="number"
                name="memory_gb"
                min="1"
                max="4096"
                value={form.memory_gb}
                onChange={handleChange}
                required
              />
            </label>

            <label>
              Storage (GB)
              <input
                type="number"
                name="storage_gb"
                min="1"
                max="100000"
                value={form.storage_gb}
                onChange={handleChange}
                required
              />
            </label>

            <label className="ci-full-field">
              Notes
              <textarea
                name="notes"
                value={form.notes}
                onChange={handleChange}
                placeholder="Optional resource details..."
                rows="3"
              />
            </label>
          </div>

          <div className="ci-form-actions">
            <button
              type="button"
              className="ci-secondary-button"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="ci-primary-button"
              disabled={saving}
            >
              <Save size={15} />
              {saving ? "Saving..." : "Save resource"}
            </button>
          </div>
        </form>
      )}

      <div className="ci-inventory-panel">
        <div className="ci-inventory-heading">
          <div>
            <h3>Infrastructure inventory</h3>
            <p>
              Server records grouped by client company
            </p>
          </div>

          <select
            aria-label="Filter by client"
            value={selectedClient}
            onChange={(event) =>
              setSelectedClient(event.target.value)
            }
          >
            <option value="all">All clients</option>

            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.company_name}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="ci-empty">
            Loading infrastructure inventory...
          </div>
        ) : visibleServers.length === 0 ? (
          <div className="ci-empty">
            <div className="ci-empty-icon">
              <Server size={25} />
            </div>

            <strong>
              No infrastructure resources yet
            </strong>

            <p>
              Add a server record and assign it to one of your
              client companies.
            </p>
          </div>
        ) : (
          <div className="ci-server-list">
            {visibleServers.map((server) => (
              <article
                className="ci-server-card"
                key={server.id}
              >
                <div className="ci-server-main">
                  <div className="ci-server-icon">
                    <Server size={20} />
                  </div>

                  <div className="ci-server-title">
                    <h4>{server.server_name}</h4>

                    <span>
                      <Building2 size={12} />
                      {server.company_name}
                    </span>

                    <small>
                      {server.hostname || "Hostname not specified"}
                    </small>
                  </div>

                  <span
                    className={`ci-status ci-status-${server.status.toLowerCase()}`}
                  >
                    {server.status}
                  </span>
                </div>

                <div className="ci-server-details">
                  <span>{server.server_type}</span>
                  <span>{server.environment}</span>

                  <span>
                    <Cpu size={13} />
                    {server.cpu_cores} vCPU
                  </span>

                  <span>
                    <Database size={13} />
                    {server.memory_gb} GB RAM
                  </span>

                  <span>
                    <HardDrive size={13} />
                    {server.storage_gb} GB
                  </span>
                </div>

                {server.notes && (
                  <p className="ci-server-notes">
                    {server.notes}
                  </p>
                )}

                <div className="ci-server-actions">
                  <label>
                    Update status

                    <select
                      value={server.status}
                      onChange={(event) =>
                        updateStatus(
                          server.id,
                          event.target.value
                        )
                      }
                    >
                      <option>Running</option>
                      <option>Stopped</option>
                      <option>Maintenance</option>
                    </select>
                  </label>

                  <button
                    type="button"
                    className="ci-delete-button"
                    onClick={() => deleteServer(server.id)}
                    title="Delete infrastructure record"
                  >
                    <Trash2 size={15} />
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
