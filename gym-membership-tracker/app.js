const PLAN_PRICES = { basic: 29, standard: 49, premium: 79 };

class GymMembershipTracker {
  constructor() {
    this.members = JSON.parse(localStorage.getItem('gym_members') || '[]');
    this.sortField = 'name';
    this.sortAsc = true;
    this.bindEvents();
    this.render();
  }

  save() {
    localStorage.setItem('gym_members', JSON.stringify(this.members));
  }

  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  getStatus(member) {
    if (member.status === 'frozen') return 'frozen';
    const today = new Date().toISOString().split('T')[0];
    if (member.endDate < today) return 'expired';
    return member.status;
  }

  getFilteredMembers() {
    const search = document.getElementById('search').value.toLowerCase();
    const statusFilter = document.getElementById('filter-status').value;
    const planFilter = document.getElementById('filter-plan').value;

    let filtered = this.members.filter(m => {
      const name = `${m.firstName} ${m.lastName}`.toLowerCase();
      const matchSearch = !search ||
        name.includes(search) ||
        m.email.toLowerCase().includes(search) ||
        (m.phone && m.phone.includes(search));
      const actualStatus = this.getStatus(m);
      const matchStatus = statusFilter === 'all' || actualStatus === statusFilter;
      const matchPlan = planFilter === 'all' || m.plan === planFilter;
      return matchSearch && matchStatus && matchPlan;
    });

    filtered.sort((a, b) => {
      let valA, valB;
      if (this.sortField === 'name') {
        valA = `${a.firstName} ${a.lastName}`.toLowerCase();
        valB = `${b.firstName} ${b.lastName}`.toLowerCase();
      } else if (this.sortField === 'status') {
        valA = this.getStatus(a);
        valB = this.getStatus(b);
      } else {
        valA = (a[this.sortField] || '').toLowerCase?.() ?? a[this.sortField];
        valB = (b[this.sortField] || '').toLowerCase?.() ?? b[this.sortField];
      }
      if (valA < valB) return this.sortAsc ? -1 : 1;
      if (valA > valB) return this.sortAsc ? 1 : -1;
      return 0;
    });

    return filtered;
  }

  updateStats() {
    const total = this.members.length;
    const active = this.members.filter(m => this.getStatus(m) === 'active').length;
    const expired = this.members.filter(m => this.getStatus(m) === 'expired').length;
    const revenue = this.members
      .filter(m => this.getStatus(m) === 'active')
      .reduce((sum, m) => sum + (PLAN_PRICES[m.plan] || 0), 0);

    document.getElementById('total-members').textContent = total;
    document.getElementById('active-members').textContent = active;
    document.getElementById('expired-members').textContent = expired;
    document.getElementById('monthly-revenue').textContent = `$${revenue.toLocaleString()}`;
  }

  renderTable() {
    const tbody = document.getElementById('members-tbody');
    const emptyState = document.getElementById('empty-state');
    const filtered = this.getFilteredMembers();

    if (filtered.length === 0) {
      tbody.innerHTML = '';
      emptyState.style.display = 'block';
      return;
    }

    emptyState.style.display = 'none';
    tbody.innerHTML = filtered.map(m => {
      const status = this.getStatus(m);
      return `<tr>
        <td><strong>${this.escapeHtml(m.firstName)} ${this.escapeHtml(m.lastName)}</strong></td>
        <td>${this.escapeHtml(m.email)}</td>
        <td>${this.escapeHtml(m.phone || '-')}</td>
        <td><span class="plan-badge plan-${m.plan}">${m.plan}</span></td>
        <td><span class="badge badge-${status}">${status}</span></td>
        <td>${this.formatDate(m.startDate)}</td>
        <td>${this.formatDate(m.endDate)}</td>
        <td class="actions-cell">
          <button class="btn btn-small btn-primary" onclick="app.editMember('${m.id}')">Edit</button>
          <button class="btn btn-small btn-danger" onclick="app.deleteMember('${m.id}')">Delete</button>
        </td>
      </tr>`;
    }).join('');
  }

  render() {
    this.updateStats();
    this.renderTable();
  }

  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  formatDate(dateStr) {
    if (!dateStr) return '-';
    const [year, month, day] = dateStr.split('-');
    return `${month}/${day}/${year}`;
  }

  openModal(member = null) {
    const modal = document.getElementById('modal-overlay');
    const title = document.getElementById('modal-title');
    const form = document.getElementById('member-form');

    form.reset();

    if (member) {
      title.textContent = 'Edit Member';
      document.getElementById('member-id').value = member.id;
      document.getElementById('first-name').value = member.firstName;
      document.getElementById('last-name').value = member.lastName;
      document.getElementById('email').value = member.email;
      document.getElementById('phone').value = member.phone || '';
      document.getElementById('plan').value = member.plan;
      document.getElementById('status').value = member.status;
      document.getElementById('start-date').value = member.startDate;
      document.getElementById('end-date').value = member.endDate;
      document.getElementById('notes').value = member.notes || '';
    } else {
      title.textContent = 'Add Member';
      document.getElementById('member-id').value = '';
      document.getElementById('start-date').value = new Date().toISOString().split('T')[0];
      const endDate = new Date();
      endDate.setFullYear(endDate.getFullYear() + 1);
      document.getElementById('end-date').value = endDate.toISOString().split('T')[0];
    }

    modal.classList.add('open');
  }

  closeModal() {
    document.getElementById('modal-overlay').classList.remove('open');
  }

  saveMember() {
    const id = document.getElementById('member-id').value;
    const member = {
      id: id || this.generateId(),
      firstName: document.getElementById('first-name').value.trim(),
      lastName: document.getElementById('last-name').value.trim(),
      email: document.getElementById('email').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      plan: document.getElementById('plan').value,
      status: document.getElementById('status').value,
      startDate: document.getElementById('start-date').value,
      endDate: document.getElementById('end-date').value,
      notes: document.getElementById('notes').value.trim(),
    };

    if (id) {
      const idx = this.members.findIndex(m => m.id === id);
      if (idx !== -1) this.members[idx] = member;
    } else {
      this.members.push(member);
    }

    this.save();
    this.closeModal();
    this.render();
  }

  editMember(id) {
    const member = this.members.find(m => m.id === id);
    if (member) this.openModal(member);
  }

  deleteMember(id) {
    const member = this.members.find(m => m.id === id);
    if (!member) return;
    if (!confirm(`Delete ${member.firstName} ${member.lastName}?`)) return;
    this.members = this.members.filter(m => m.id !== id);
    this.save();
    this.render();
  }

  bindEvents() {
    document.getElementById('add-member-btn').addEventListener('click', () => this.openModal());
    document.getElementById('modal-close').addEventListener('click', () => this.closeModal());
    document.getElementById('cancel-btn').addEventListener('click', () => this.closeModal());

    document.getElementById('modal-overlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.closeModal();
    });

    document.getElementById('member-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveMember();
    });

    document.getElementById('search').addEventListener('input', () => this.render());
    document.getElementById('filter-status').addEventListener('change', () => this.render());
    document.getElementById('filter-plan').addEventListener('change', () => this.render());

    document.querySelectorAll('.members-table th[data-sort]').forEach(th => {
      th.addEventListener('click', () => {
        const field = th.dataset.sort;
        if (this.sortField === field) {
          this.sortAsc = !this.sortAsc;
        } else {
          this.sortField = field;
          this.sortAsc = true;
        }
        this.render();
      });
    });
  }
}

const app = new GymMembershipTracker();
