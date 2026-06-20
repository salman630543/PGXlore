import { Link } from 'react-router-dom'
import AdminDataTable from '../../components/admin/AdminDataTable'
import { useToast } from '../../components/Toast'
import { useAdmin } from '../../contexts/AdminContext'
import { useAuth } from '../../contexts/AuthContext'
import { formatCurrentBillIncluded, formatNoticePeriod } from '../../utils/formatPolicy'
import {
  canModifyPg,
  isBackendPgOwner,
  listingStatusLabel,
} from '../../utils/pgPermissions'
import { getSharingLabel, sharingToEntries } from '../../utils/sharingTypes'
import { getStartingRent } from '../../utils/vacancy'

function ListingStatusBadge({ pg, pendingDeletion }) {
  if (pendingDeletion) {
    return <span className="admin-badge admin-badge--pending">Deletion pending</span>
  }
  const status = pg.listingStatus || 'approved'
  if (status === 'approved') {
    return <span className="admin-badge admin-badge--approved">{pg.availabilityStatus || 'active'}</span>
  }
  const tone = status === 'rejected' ? 'rejected' : 'pending'
  return <span className={`admin-badge admin-badge--${tone}`}>{listingStatusLabel(status)}</span>
}

export default function AdminPGListPage() {
  const { state, requestPGDeletion, getPendingDeletionRequest } = useAdmin()
  const { session, canRequestPGDeletion } = useAuth()
  const { showToast } = useToast()
  const isOwner = isBackendPgOwner(session)

  const handleRequestDeletion = (pg) => {
    if (!canModifyPg(pg, session)) {
      showToast('You can only request deletion for PG listings that you own.', 'error')
      return
    }
    if (getPendingDeletionRequest(pg.id)) {
      showToast('A deletion request is already pending for this PG.', 'error')
      return
    }
    const reason = window.prompt(`Request deletion of "${pg.name}".\nOptional reason for the reviewer:`, '')
    if (reason === null) return
    const result = requestPGDeletion({ pgId: pg.id, reason, requestedBy: session })
    if (!result.ok) {
      showToast(result.message, 'error')
      return
    }
    showToast('Deletion request submitted. The PG stays active until a reviewer approves it.')
  }

  const columns = [
    { key: 'name', label: 'PG Name', render: (row) => <span className="font-medium text-main">{row.name}</span> },
    { key: 'area', label: 'Area' },
    { key: 'gender', label: 'Gender' },
    {
      key: 'sharing',
      label: 'Sharing types',
      render: (row) => (
        <div className="sharing-type-chips max-w-[220px]">
          {sharingToEntries(row.sharing).map((entry) => (
            <span key={entry.type} className="sharing-type-chip">
              {getSharingLabel(entry.type)}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'rent',
      label: 'From',
      render: (row) => `₹${getStartingRent(row.sharing).toLocaleString('en-IN')}`,
    },
    {
      key: 'noticePeriodDays',
      label: 'Notice',
      render: (row) => (
        <span className="text-muted">{formatNoticePeriod(row.noticePeriodDays)}</span>
      ),
    },
    {
      key: 'currentBillIncluded',
      label: 'Current bill',
      render: (row) => (
        <span className="text-muted">{formatCurrentBillIncluded(row.currentBillIncluded)}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <ListingStatusBadge pg={row} pendingDeletion={getPendingDeletionRequest(row.id)} />
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => {
        const pending = getPendingDeletionRequest(row.id)
        const canEdit = canModifyPg(row, session)
        const canDelete = canRequestPGDeletion && canModifyPg(row, session)
        return (
          <div className="flex flex-wrap gap-2">
            <Link to={`/admin/pgs/${row.id}`} className="action-btn action-btn--view">
              View
            </Link>
            {canEdit ? (
              <Link to={`/admin/pgs/${row.id}/edit`} className="action-btn action-btn--edit">
                Edit
              </Link>
            ) : null}
            {canDelete &&
              (pending ? (
                <span className="text-xs text-amber-600 dark:text-amber-400">Awaiting review</span>
              ) : (
                <button type="button" onClick={() => handleRequestDeletion(row)} className="action-btn action-btn--danger">
                  Delete
                </button>
              ))}
          </div>
        )
      },
    },
  ]

  const rows = state.pgs.map((pg) => ({
    ...pg,
    _key: pg.id,
    availabilityStatus: pg.availabilityStatus || 'active',
  }))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {isOwner
            ? 'Your PG listings only. New and edited listings need admin approval before they appear on the public site. Deletion also requires reviewer approval.'
            : 'Add and edit PGs. Owner submissions need admin approval. Deletion needs reviewer approval — the PG stays active until then.'}
        </p>
        <Link to="/admin/pgs/new" className="action-btn action-btn--add">
          <span aria-hidden>＋</span> Add New PG
        </Link>
      </div>
      <AdminDataTable
        columns={columns}
        rows={rows}
        searchKeys={['name', 'area', 'gender']}
        searchPlaceholder="Search PGs…"
      />
    </div>
  )
}
