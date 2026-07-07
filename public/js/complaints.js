const API_URL = "http://localhost:5000";

if (localStorage.getItem("adminUser") === null) {
    window.location.href = "/html/login.html";
}

function applyAccountantSidebarRestrictions() {
    const currentRole = localStorage.getItem('userRole')?.toLowerCase();
    if (currentRole !== 'accountant') return;

    const links = document.querySelectorAll('.sidebar-menu a');
    links.forEach(link => {
        const href = (link.getAttribute('href') || '').toLowerCase();
        const onclick = (link.getAttribute('onclick') || '').toLowerCase();
        const label = (link.textContent || '').toLowerCase();
        if (!href.includes('billing') && !href.includes('expenses') && !onclick.includes('logout') && !label.includes('logout')) {
            link.style.display = 'none';
        }
    });
}
applyAccountantSidebarRestrictions();

function logout() {
    localStorage.clear();
    window.location.href = "/html/login.html";
}

// Global cached array variable to store matching available staff
let technicalStaffCache = [];

// 📊 Fetch active staff from database matrix who are marked 'Available'
async function syncAvailableStaffCache() {
    try {
        const response = await fetch(`${API_URL}/api/staff`);
        const data = await response.json();
        technicalStaffCache = Array.isArray(data) ? data : [];
    } catch (err) {
        console.error("❌ Failed to synchronize technical crew telemetry layers:", err);
        technicalStaffCache = [];
    }
}

// Page load hote hi complaints load karein
document.addEventListener("DOMContentLoaded", () => {
    syncAvailableStaffCache();
    loadComplaints();
});

async function loadComplaints() {
    await syncAvailableStaffCache();

    fetch(`${API_URL}/api/complaints`)
        .then(res => res.json())
        .then(response => {
            if (!response.success) {
                console.error("Error loading complaints:", response.message || response.error);
                return;
            }

            const allComplaints = response.data || [];
            const activeBody = document.querySelector("#activeComplaintsTable tbody");
            const resolvedBody = document.querySelector("#resolvedComplaintsTable tbody");

            if (!activeBody || !resolvedBody) return;

            activeBody.innerHTML = "";
            resolvedBody.innerHTML = "";

            allComplaints.forEach(complaint => {
                const statusClean = (complaint.status || "").trim().toLowerCase();

                if (statusClean === 'resolved') {
                    const row = `
                        <tr style="border-bottom: 1px solid rgba(255,255,255,0.04);">
                            <td style="padding: 12px 8px; font-weight: 600;">${complaint.resident_name || 'System User'}</td>
                            <td>${complaint.house_no || '-'}</td>
                            <td style="color: #94a3b8; font-style: italic;">${complaint.description || '-'}</td>
                            <td><span class="badge-category">${complaint.category || 'General'}</span></td>
                            <td><span style="color: #10b981; font-weight: 600; background: rgba(16,185,129,0.1); padding: 4px 8px; border-radius: 4px;"><i class="fa-solid fa-check"></i> Fixed</span></td>
                            <td style="text-align: right; padding-right: 20px; color: #64748b; font-size: 0.8rem;">${complaint.resolved_at ? new Date(complaint.resolved_at).toLocaleString() : 'Resolved Successfully'}</td>
                        </tr>
                    `;
                    resolvedBody.innerHTML += row;
                } else {
                    const userRole = localStorage.getItem('userRole') || '';
                    let actionButton = '';
                    const isAssigned = Boolean(complaint.assigned_staff_id || (complaint.status || '').toLowerCase() === 'assigned');

                    if (userRole.toLowerCase() !== 'accountant') {
                        if (isAssigned) {
                            const assignedName = complaint.assigned_staff_name || 'Assigned Staff';
                            const assignedRole = complaint.assigned_staff_role || 'Technical Staff';
                            actionButton = `
                                <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px;">
                                    <span style="background:rgba(16,185,129,0.12); color:#10b981; border:1px solid rgba(16,185,129,0.2); padding:6px 8px; border-radius:4px; font-size:0.8rem; font-weight:600;">
                                        <i class="fa-solid fa-user-check"></i> Assigned to ${assignedName} (${assignedRole})
                                    </span>
                                    <button style="background:#10b981; color:white; border:none; padding:6px 12px; border-radius:4px; cursor:pointer; font-weight:600; font-size:0.8rem;" onclick="markAsResolved(${complaint.id})"><i class="fa-solid fa-check-double"></i> Mark Fixed</button>
                                </div>`;
                        } else {
                            const staffOptions = technicalStaffCache.length > 0
                                ? technicalStaffCache.map(staff => {
                                    const staffName = staff.username || staff.name || 'Technical Staff';
                                    const staffRole = staff.role || staff.position || 'Operator';
                                    return `<option value="${staff.id}">${staffName} (${staffRole})</option>`;
                                }).join('')
                                : '<option value="">No staff available</option>';

                            actionButton = `
                                <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px;">
                                    <div style="display:flex; gap:6px; flex-wrap:wrap; justify-content:flex-end;">
                                        <select id="assign-select-${complaint.id}" style="padding:6px 8px; border-radius:4px; border:1px solid rgba(255,255,255,0.12); background:#0f172a; color:#f8fafc; font-size:0.8rem; min-width:140px;">
                                            <option value="">Select staff</option>
                                            ${staffOptions}
                                        </select>
                                        <button style="background:#3b82f6; color:white; border:none; padding:6px 10px; border-radius:4px; cursor:pointer; font-weight:600; font-size:0.8rem;" onclick="executeStaffDeployment(${complaint.id})"><i class="fa-solid fa-user-plus"></i> Assign</button>
                                    </div>
                                    <button style="background:#10b981; color:white; border:none; padding:6px 12px; border-radius:4px; cursor:pointer; font-weight:600; font-size:0.8rem;" onclick="markAsResolved(${complaint.id})"><i class="fa-solid fa-check-double"></i> Mark Fixed</button>
                                </div>`;
                        }
                    } else {
                        actionButton = `<span style="color:#64748b; font-size:0.8rem;">Pending Action</span>`;
                    }

                    const row = `
                        <tr style="border-bottom: 1px solid rgba(255,255,255,0.04);">
                            <td style="padding: 12px 8px; font-weight: 600;">${complaint.resident_name || 'System User'}</td>
                            <td>${complaint.house_no || '-'}</td>
                            <td>${complaint.description || '-'}</td>
                            <td>${complaint.category || 'General'}</td>
                            <td><span style="color: #f59e0b; font-weight: 600; background: rgba(245,158,11,0.1); padding: 4px 8px; border-radius: 4px;">Active</span></td>
                            <td style="text-align: right; padding-right: 20px;">${actionButton}</td>
                        </tr>
                    `;
                    activeBody.innerHTML += row;
                }
            });
        })
        .catch(err => console.error("Error loading complaints:", err));
}

function markAsResolved(complaintId) {
    const currentRole = localStorage.getItem('userRole') || '';

    if (confirm("Have you successfully resolved this infrastructural/resident issue?")) {
        fetch(`${API_URL}/api/resolve-complaint/${complaintId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'user-role': currentRole
            }
        })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                alert("Issue moved to Resolved History Archive.");
                loadComplaints();
            } else {
                alert(data.message || 'Could not update complaint status.');
            }
        })
        .catch(err => console.error("Error updating status:", err));
    }
}

// 🚀 Core operational action button dispatch mapping rule
async function executeStaffDeployment(complaintId) {
    const selectWidget = document.getElementById(`assign-select-${complaintId}`);
    if (!selectWidget || !selectWidget.value) {
        alert("Please map an available staff candidate signature first before initializing trigger.");
        return;
    }
    const targetStaffId = selectWidget.value;

    try {
        const response = await fetch(`${API_URL}/api/complaints/assign`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ complaint_id: complaintId, staff_id: targetStaffId })
        });

        if (response.ok) {
            alert("🎉 Technical crew deployed! Real-time WhatsApp alert data parameters transmitted safely to operators phone!");
            loadComplaints(); // Refresh current table parameters instantly without shifting layout
        } else {
            alert("❌ Operational system error tracking transaction indices.");
        }
    } catch (err) {
        alert("❌ Payout allocation node validation terminal timeout.");
    }
}

window.addEventListener('DOMContentLoaded', () => {
    loadComplaints();
    window.executeStaffDeployment = executeStaffDeployment;
    window.markAsResolved = markAsResolved;
});