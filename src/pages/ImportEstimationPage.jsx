import { useRef, useState } from 'react'
import { Download, FileSpreadsheet, FileUp, Save, Trash2, TriangleAlert } from 'lucide-react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { FormError } from '../components/fields.jsx'
import { Button, Card, PageHeader } from '../components/ui.jsx'
import { plural } from '../lib/dates.js'
import { ESTIMATE_UNITS, ITEM_CATEGORIES, parseQuantity, rowProblems, titleProblem } from '../lib/validateEstimate.js'
import { useStore } from '../store.jsx'

const FIELDS = [
  ['item', 'Item name', true],
  ['quantity', 'Quantity', true],
  ['unit', 'Unit', false],
  ['category', 'Category', false],
]
const cellBox = (error) =>
  `h-10 w-full rounded-lg border bg-white px-3 text-sm outline-none focus:ring-2 ${
    error ? 'border-danger focus:ring-danger/30' : 'border-line focus:border-action focus:ring-action/30'
  }`

/** Problems to show: the file's own wording until the user changes that cell. */
function problemsOf(row) {
  const problems = rowProblems(row)
  for (const field of Object.keys(problems)) {
    if (row.fileProblems[field] && !row.edited[field]) problems[field] = row.fileProblems[field]
  }
  return problems
}

function toRows(items) {
  return items.map((item, index) => ({
    key: `${item.row}-${index}`,
    row: item.row,
    name: item.name,
    category: item.category,
    quantity: item.quantity === '' ? '' : String(item.quantity),
    unit: item.unit,
    fileProblems: item.problems,
    edited: {},
    serverProblems: {},
  }))
}

function StartCard({ busy, onFile, error }) {
  const input = useRef(null)
  return (
    <Card className="p-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-line p-5">
          <h2 className="font-semibold">Option 1: Use the BuildWise template</h2>
          <p className="mt-1 mb-4 text-sm text-muted">
            It lists common materials and their units. Enter only the quantities you need, save it, then upload it here.
          </p>
          <a
            href="/api/estimation-template"
            download
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-line bg-white px-5 text-[15px] font-semibold hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-action"
          >
            <Download size={18} aria-hidden="true" /> Download template
          </a>
        </div>
        <div className="rounded-xl border border-line p-5">
          <h2 className="font-semibold">Option 2: Upload your own Excel file</h2>
          <p className="mt-1 text-sm text-muted">
            Any .xlsx file with a row of column names. After uploading, you choose which columns hold the item name,
            quantity and unit.
          </p>
        </div>
      </div>
      <div className="mt-6 flex flex-col items-center rounded-xl border-2 border-dashed border-line px-6 py-10 text-center">
        <FileSpreadsheet size={40} className="text-muted" aria-hidden="true" />
        <p className="mt-3 font-medium">Upload the filled template or your own file</p>
        <p className="mb-4 text-sm text-muted">Excel workbook (.xlsx), up to 1 MB</p>
        <input
          ref={input}
          type="file"
          accept=".xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="sr-only"
          aria-label="Excel file"
          onChange={(event) => {
            const file = event.target.files[0]
            event.target.value = ''
            if (file) onFile(file)
          }}
        />
        <Button icon={FileUp} disabled={busy} onClick={() => input.current.click()}>
          {busy ? 'Reading file…' : 'Choose Excel file'}
        </Button>
      </div>
      {error && (
        <div className="mt-4">
          <FormError message={error} />
        </div>
      )}
    </Card>
  )
}

function ColumnsCard({ result, busy, onChange, onRestart }) {
  const label = (column) => `${column.letter} · ${column.header}`
  const select = (name, value, options, onPick, required) => (
    <div key={name} className="min-w-0">
      <label htmlFor={`map-${name}`} className="mb-2 block text-sm font-medium">
        {name}
        {required && ' *'}
      </label>
      <select
        id={`map-${name}`}
        value={value}
        disabled={busy}
        onChange={(event) => onPick(event.target.value)}
        className={`${cellBox(required && value === '')} h-11 disabled:bg-gray-50`}
      >
        {options}
      </select>
    </div>
  )
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Columns</h2>
          <p className="mt-1 text-sm text-muted">
            {result.fileName}
            {result.sheets.length > 1 && ` · sheet "${result.sheet}"`}. Check that each field reads from the right
            column.
          </p>
        </div>
        <Button variant="secondary" onClick={onRestart} disabled={busy}>
          Choose another file
        </Button>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {result.sheets.length > 1 &&
          select(
            'Sheet',
            result.sheet,
            result.sheets.map((sheet) => <option key={sheet}>{sheet}</option>),
            (sheet) => onChange({ sheet }),
          )}
        {FIELDS.map(([field, name, required]) =>
          select(
            name,
            result.mapping[field] ?? '',
            [
              <option key="none" value="">
                {required ? 'Choose a column' : 'Not in the file'}
              </option>,
              ...result.columns.map((column) => (
                <option key={column.index} value={column.index}>
                  {label(column)}
                </option>
              )),
            ],
            (value) => onChange({ mapping: { ...result.mapping, [field]: value === '' ? undefined : Number(value) } }),
            required,
          ),
        )}
      </div>
      {!result.ready && (
        <p role="alert" className="mt-4 flex items-center gap-2 text-sm text-danger-text">
          <TriangleAlert size={16} aria-hidden="true" /> Choose the columns for the item name and the quantity.
        </p>
      )}
    </Card>
  )
}

/** `focus` is null for every row, or the keys of the rows that had problems when the filter was turned on. */
function PreviewTable({ rows, focus, onEdit, onRemove }) {
  // A row stays in the filtered list once fixed, so it does not vanish while being typed in.
  const shown = rows.filter((row) => !focus || focus.has(row.key))
  const head = 'px-3 py-3 text-left text-xs font-semibold tracking-wide text-muted uppercase'
  return (
    <div className="relative max-h-[640px] overflow-auto">
      <table className="w-full min-w-[1000px] text-sm">
        <thead className="sticky top-0 z-[1] border-y border-line bg-gray-50">
          <tr>
            <th scope="col" className={`${head} w-16 pl-6`}>Row</th>
            <th scope="col" className={head}>Item</th>
            <th scope="col" className={`${head} w-44`}>Category</th>
            <th scope="col" className={`${head} w-36`}>Quantity</th>
            <th scope="col" className={`${head} w-32`}>Unit</th>
            <th scope="col" className={`${head} w-64`}>Problem</th>
            <th scope="col" className={`${head} w-16 pr-6 text-right`}>
              <span className="sr-only">Remove</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map((row) => {
            const problems = { ...problemsOf(row), ...row.serverProblems }
            const bad = Object.keys(problems).length > 0
            const id = (field) => `${row.key}-${field}`
            const describe = (field) => ({
              'aria-invalid': Boolean(problems[field]),
              'aria-describedby': bad ? id('problem') : undefined,
            })
            return (
              <tr key={row.key} className={`border-b border-line align-top ${bad ? 'bg-red-50/60' : ''}`}>
                <td className="py-3 pr-3 pl-6 text-muted">{row.row}</td>
                <td className="px-3 py-2">
                  <input
                    aria-label={`Item name, row ${row.row}`}
                    value={row.name}
                    onChange={(event) => onEdit(row.key, 'name', event.target.value)}
                    className={cellBox(problems.name)}
                    {...describe('name')}
                  />
                </td>
                <td className="px-3 py-2">
                  <select
                    aria-label={`Category, row ${row.row}`}
                    value={row.category}
                    onChange={(event) => onEdit(row.key, 'category', event.target.value)}
                    className={cellBox(problems.category)}
                    {...describe('category')}
                  >
                    {!row.category && <option value="">Choose</option>}
                    {Object.entries(ITEM_CATEGORIES).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-3 py-2">
                  <input
                    aria-label={`Quantity, row ${row.row}`}
                    inputMode="decimal"
                    value={row.quantity}
                    onChange={(event) => onEdit(row.key, 'quantity', event.target.value)}
                    className={cellBox(problems.quantity)}
                    {...describe('quantity')}
                  />
                </td>
                <td className="px-3 py-2">
                  <select
                    aria-label={`Unit, row ${row.row}`}
                    value={row.unit}
                    onChange={(event) => onEdit(row.key, 'unit', event.target.value)}
                    className={cellBox(problems.unit)}
                    {...describe('unit')}
                  >
                    {!row.unit && <option value="">Choose</option>}
                    {ESTIMATE_UNITS.map((unit) => (
                      <option key={unit}>{unit}</option>
                    ))}
                  </select>
                </td>
                <td id={id('problem')} className="px-3 py-3 text-[13px] text-danger-text">
                  {Object.values(problems).map((text) => (
                    <p key={text}>{text}</p>
                  ))}
                  {!bad && <span className="text-green-700">Ready</span>}
                </td>
                <td className="py-2 pr-6 pl-3 text-right">
                  <button
                    type="button"
                    onClick={() => onRemove(row.key)}
                    aria-label={`Remove row ${row.row}`}
                    className="rounded-lg p-2.5 text-muted hover:bg-red-50 hover:text-danger-text focus-visible:outline-2 focus-visible:outline-action"
                  >
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                </td>
              </tr>
            )
          })}
          {!shown.length && (
            <tr>
              <td colSpan={7} className="px-6 py-10 text-center text-muted">
                {rows.length ? 'Every row is ready.' : 'There are no rows left. Choose another file to start again.'}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

export default function ImportEstimationPage() {
  const { id } = useParams()
  const { projects, request, refreshProject } = useStore()
  const navigate = useNavigate()
  const [file, setFile] = useState(null)
  const [result, setResult] = useState(null)
  const [rows, setRows] = useState([])
  const [title, setTitle] = useState('')
  const [titleTouched, setTitleTouched] = useState(false)
  const [focus, setFocus] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const project = projects.find((p) => p.id === id)
  if (!project) return <Navigate to="/projects" replace />
  if (project.status === 'Closed') return <Navigate to={`/projects/${id}`} replace />
  const base = `/projects/${encodeURIComponent(id)}`

  const read = async (chosen, { sheet, mapping } = {}) => {
    const form = new FormData()
    form.append('file', chosen)
    if (sheet) form.append('sheet', sheet)
    if (mapping) for (const [field] of FIELDS) form.append(field, mapping[field] ?? '')
    setBusy(true)
    setError('')
    try {
      const answer = await request('POST', `${base}/estimations/read`, form)
      setFile(chosen)
      setResult(answer)
      setRows(toRows(answer.items))
      setFocus(null)
      if (!title) setTitle(chosen.name.replace(/\.[^.]+$/, '').slice(0, 100))
    } catch (problem) {
      setError(problem.message)
    } finally {
      setBusy(false)
    }
  }

  const edit = (key, field, value) =>
    setRows((list) =>
      list.map((row) =>
        row.key === key
          ? { ...row, [field]: value, edited: { ...row.edited, [field]: true }, serverProblems: {} }
          : row,
      ),
    )
  const remove = (key) => setRows((list) => list.filter((row) => row.key !== key))
  const hasProblems = (row) => Object.keys({ ...problemsOf(row), ...row.serverProblems }).length > 0
  const focusOnProblems = (list) => setFocus(new Set(list.filter(hasProblems).map((row) => row.key)))
  const blankQuantities = rows.filter((row) => !String(row.quantity).trim())
  const problemCount = rows.filter(hasProblems).length
  const titleError = titleTouched ? titleProblem(title) : ''

  const save = async () => {
    setTitleTouched(true)
    if (titleProblem(title) || problemCount || !rows.length) {
      setError(
        !rows.length
          ? 'There are no rows to save.'
          : problemCount
            ? `Fix or remove the ${plural(problemCount, 'row')} with problems first.`
            : titleProblem(title),
      )
      if (problemCount) focusOnProblems(rows)
      return
    }
    setBusy(true)
    setError('')
    try {
      const items = rows.map((row) => ({
        name: row.name.trim(),
        category: row.category,
        quantity: parseQuantity(row.quantity),
        unit: row.unit,
      }))
      const saved = await request('POST', `${base}/estimations`, { title: title.trim(), items })
      refreshProject(saved.project)
      navigate(`${base}/cost`, { state: { imported: saved.title } })
    } catch (problem) {
      setError(problem.message)
      // Server messages are keyed 'items.3.quantity'.
      const fields = problem.fields ?? {}
      setRows((list) =>
        list.map((row, index) => {
          const serverProblems = {}
          for (const field of ['name', 'category', 'quantity', 'unit']) {
            if (fields[`items.${index}.${field}`]) serverProblems[field] = fields[`items.${index}.${field}`]
          }
          return { ...row, serverProblems }
        }),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        crumbs={[
          { label: 'Projects', to: '/projects' },
          { label: project.name, to: base },
          { label: 'Import estimation' },
        ]}
        title="Import estimation"
        subtitle="Bring in your material list from Excel. Nothing is saved until you check the rows and save."
      />
      {!result ? (
        <StartCard busy={busy} onFile={(chosen) => read(chosen)} error={error} />
      ) : (
        <div className="grid grid-cols-1 gap-6">
          <ColumnsCard
            result={result}
            busy={busy}
            onChange={(change) => read(file, { sheet: change.sheet ?? result.sheet, mapping: change.mapping })}
            onRestart={() => {
              setResult(null)
              setRows([])
              setError('')
              setTitle('')
            }}
          />
          {result.ready && (
            <Card>
              <div className="grid gap-4 p-6 lg:grid-cols-[minmax(0,26rem)_1fr] lg:items-end">
                <div>
                  <label htmlFor="estimation-title" className="mb-2 block text-sm font-medium">
                    Estimation title *
                  </label>
                  <input
                    id="estimation-title"
                    value={title}
                    maxLength={100}
                    onChange={(event) => setTitle(event.target.value)}
                    onBlur={() => setTitleTouched(true)}
                    aria-invalid={Boolean(titleError)}
                    aria-describedby={titleError ? 'estimation-title-error' : undefined}
                    className={`${cellBox(titleError)} h-12`}
                  />
                  {titleError && (
                    <p id="estimation-title-error" className="mt-1.5 text-[13px] text-danger-text">
                      {titleError}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 lg:justify-end">
                  <p role="status" className="text-sm">
                    <span className="font-semibold">{plural(rows.length, 'row')}</span>
                    {problemCount > 0 ? (
                      <span className="text-danger-text"> · {problemCount} with problems</span>
                    ) : (
                      rows.length > 0 && <span className="text-green-700"> · all ready</span>
                    )}
                    {result.skipped > 0 && <span className="text-muted"> · {result.skipped} empty rows skipped</span>}
                  </p>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={Boolean(focus)}
                      onChange={(event) => (event.target.checked ? focusOnProblems(rows) : setFocus(null))}
                      className="size-4 accent-[#cc4a12]"
                    />
                    Show only rows with problems
                  </label>
                  {blankQuantities.length > 0 && (
                    <Button
                      variant="secondary"
                      icon={Trash2}
                      onClick={() => setRows((list) => list.filter((row) => String(row.quantity).trim()))}
                    >
                      Remove {plural(blankQuantities.length, 'row')} with no quantity
                    </Button>
                  )}
                </div>
              </div>
              {result.truncated && (
                <p className="mx-6 mb-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-yellow-800">
                  Only the first 500 rows were read. Split larger estimations into several files.
                </p>
              )}
              <PreviewTable rows={rows} focus={focus} onEdit={edit} onRemove={remove} />
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-b-xl bg-gray-50 px-6 py-5">
                <p className="text-sm text-muted">Saved estimations appear on the Expected Cost page.</p>
                <div className="flex flex-wrap gap-3">
                  <Button variant="secondary" to={base}>
                    Cancel
                  </Button>
                  <Button icon={Save} disabled={busy} onClick={save}>
                    {busy ? 'Saving…' : 'Save estimation'}
                  </Button>
                </div>
                <div className="w-full empty:hidden">
                  <FormError message={error} />
                </div>
              </div>
            </Card>
          )}
          {!result.ready && <FormError message={error} />}
        </div>
      )}
    </>
  )
}
