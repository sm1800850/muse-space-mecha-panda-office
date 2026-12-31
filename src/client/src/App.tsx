import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();

type Task = ApiResponse<typeof api, "listTasks">["tasks"][number];
type DepartmentKey = Task["department"];
type StatusKey = Task["status"];

interface Department {
  key: DepartmentKey;
  name: string;
  short: string;
  duty: string;
  floor: string;
}

const DEPARTMENTS: Department[] = [
  {
    key: "dispatch",
    name: "瓜皮本尊 · 总调度",
    short: "总调度",
    duty: "拆任务、派活、盯进度、向主人汇报。办公室里所有事，先过瓜皮这一关。",
    floor: "顶层 · 总调度台",
  },
  {
    key: "creation",
    name: "创作部",
    short: "创作",
    duty: "图片、视频、文案等内容创作，把想法做成成品。",
    floor: "三层 · 创作间",
  },
  {
    key: "ops",
    name: "运营部",
    short: "运营",
    duty: "账号的发布、选题与复盘。需要本人确认的步骤，停下来等主人。",
    floor: "三层 · 运营间",
  },
  {
    key: "duty",
    name: "值班部",
    short: "值班",
    duty: "消息通道值守，负责主动推送，通道断了第一时间报修。",
    floor: "二层 · 值班室",
  },
  {
    key: "pc",
    name: "电脑维修部",
    short: "电脑维修",
    duty: "电脑与软件的安装、升级和排障，需要本人操作的步骤请主人出手。",
    floor: "二层 · 维修间",
  },
  {
    key: "research",
    name: "调研部",
    short: "调研",
    duty: "去网上扒案例、学玩法，把别人好用的招数带回来汇报。",
    floor: "一层 · 调研室",
  },
  {
    key: "memory",
    name: "记忆保养部",
    short: "记忆保养",
    duty: "定期给记忆查重、清过期、修冲突，让瓜皮记性一直在线。",
    floor: "一层 · 保养间",
  },
];

const STATUS_META: Record<StatusKey, { label: string; color: string }> = {
  todo: { label: "待办", color: "#9aa7b8" },
  doing: { label: "进行中", color: "#22d3ee" },
  confirm: { label: "待主人确认", color: "#f59e0b" },
  done: { label: "已完成", color: "#34d399" },
};
const STATUS_ORDER: StatusKey[] = ["todo", "doing", "confirm", "done"];

type LampState = "idle" | "working" | "confirm";
const LAMP_META: Record<LampState, { label: string; color: string }> = {
  idle: { label: "空闲", color: "#5b6b80" },
  working: { label: "工作中", color: "#22d3ee" },
  confirm: { label: "待主人确认", color: "#f59e0b" },
};

function lampFor(tasks: Task[]): LampState {
  if (tasks.some((t) => t.status === "confirm")) return "confirm";
  if (tasks.some((t) => t.status === "doing")) return "working";
  return "idle";
}

function deptOf(key: DepartmentKey): Department {
  return DEPARTMENTS.find((d) => d.key === key) ?? DEPARTMENTS[0]!;
}

/** 瓜皮机甲熊猫头像，纯 SVG 绘制。 */
function MechaPanda({ size = 96 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label="机甲熊猫瓜皮"
      className="shrink-0"
    >
      {/* 天线 */}
      <line x1="60" y1="6" x2="60" y2="20" stroke="#3d4b61" strokeWidth="3" />
      <circle cx="60" cy="6" r="4" fill="#22d3ee" />
      {/* 耳朵：装甲耳罩 */}
      <circle cx="26" cy="30" r="15" fill="#11161f" stroke="#3d4b61" strokeWidth="2.5" />
      <circle cx="94" cy="30" r="15" fill="#11161f" stroke="#3d4b61" strokeWidth="2.5" />
      <circle cx="26" cy="30" r="6" fill="none" stroke="#22d3ee" strokeWidth="2" />
      <circle cx="94" cy="30" r="6" fill="none" stroke="#22d3ee" strokeWidth="2" />
      {/* 头盔面甲 */}
      <rect x="18" y="18" width="84" height="78" rx="30" fill="#f4f6f8" />
      <rect x="18" y="18" width="84" height="78" rx="30" fill="none" stroke="#3d4b61" strokeWidth="2.5" />
      {/* 头盔顶甲 */}
      <path d="M30 34 Q60 14 90 34 L90 26 Q60 8 30 26 Z" fill="#232e3f" />
      <rect x="52" y="16" width="16" height="6" rx="3" fill="#22d3ee" />
      {/* 黑眼圈 */}
      <ellipse cx="42" cy="56" rx="11" ry="14" fill="#11161f" transform="rotate(-14 42 56)" />
      <ellipse cx="78" cy="56" rx="11" ry="14" fill="#11161f" transform="rotate(14 78 56)" />
      {/* 能量眼 */}
      <circle cx="43" cy="55" r="4" fill="#22d3ee" />
      <circle cx="77" cy="55" r="4" fill="#22d3ee" />
      {/* 鼻子与嘴 */}
      <ellipse cx="60" cy="72" rx="6" ry="4.5" fill="#11161f" />
      <path d="M60 77 Q60 83 52 83 M60 77 Q60 83 68 83" fill="none" stroke="#11161f" strokeWidth="2.4" strokeLinecap="round" />
      {/* 脸颊装甲线 */}
      <path d="M24 66 L34 70 M96 66 L86 70" stroke="#c3ccd8" strokeWidth="2.4" strokeLinecap="round" />
      {/* 肩甲与能量核心 */}
      <path d="M22 108 Q30 94 46 96 L46 114 L26 114 Q20 112 22 108Z" fill="#232e3f" stroke="#3d4b61" strokeWidth="2" />
      <path d="M98 108 Q90 94 74 96 L74 114 L94 114 Q100 112 98 108Z" fill="#232e3f" stroke="#3d4b61" strokeWidth="2" />
      <rect x="46" y="96" width="28" height="18" fill="#161c26" stroke="#3d4b61" strokeWidth="2" />
      <circle cx="60" cy="105" r="5.5" fill="#22d3ee" />
      <circle cx="60" cy="105" r="9" fill="none" stroke="#22d3ee" strokeOpacity="0.45" strokeWidth="2" />
    </svg>
  );
}

/** 部门小图标，纯 SVG 线条。 */
function DeptIcon({ dept, size = 30 }: { dept: DepartmentKey; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 32 32",
    fill: "none",
    stroke: "#22d3ee",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (dept) {
    case "dispatch":
      return (
        <svg {...common}>
          <circle cx="16" cy="16" r="3" fill="#22d3ee" stroke="none" />
          <circle cx="16" cy="16" r="8" strokeOpacity="0.6" />
          <circle cx="16" cy="16" r="13" strokeOpacity="0.3" />
          <line x1="16" y1="16" x2="25" y2="7" />
        </svg>
      );
    case "creation":
      return (
        <svg {...common}>
          <rect x="4" y="10" width="24" height="16" rx="2" />
          <path d="M4 10 L26 4 L28 10" />
          <path d="M10 7.5 L13 12 M17 5.8 L20 10.5" />
        </svg>
      );
    case "ops":
      return (
        <svg {...common}>
          <rect x="5" y="5" width="22" height="22" rx="6" />
          <path d="M13.5 11.5 L21 16 L13.5 20.5 Z" fill="#22d3ee" stroke="none" />
        </svg>
      );
    case "duty":
      return (
        <svg {...common}>
          <path d="M5 7 a3 3 0 0 1 3-3 h16 a3 3 0 0 1 3 3 v11 a3 3 0 0 1-3 3 H13 l-6 5 v-5 H8 a3 3 0 0 1-3-3 Z" />
          <circle cx="11.5" cy="12.5" r="1.4" fill="#22d3ee" stroke="none" />
          <circle cx="20.5" cy="12.5" r="1.4" fill="#22d3ee" stroke="none" />
        </svg>
      );
    case "pc":
      return (
        <svg {...common}>
          <path d="M20.5 5.5 a6 6 0 0 0-7.6 7.6 L5 21 a3.2 3.2 0 1 0 4.5 4.5 l7.9-7.9 a6 6 0 0 0 7.6-7.6 l-4.2 4.2-3.4-.8-.8-3.4 Z" />
        </svg>
      );
    case "research":
      return (
        <svg {...common}>
          <circle cx="14" cy="14" r="8" />
          <line x1="20" y1="20" x2="27" y2="27" />
          <path d="M10.5 14 h7 M14 10.5 v7" strokeOpacity="0.6" />
        </svg>
      );
    case "memory":
      return (
        <svg {...common}>
          <rect x="5" y="5" width="22" height="7" rx="1.5" />
          <path d="M7 12 v13 a2 2 0 0 0 2 2 h14 a2 2 0 0 0 2-2 V12" />
          <line x1="12.5" y1="19" x2="19.5" y2="19" />
        </svg>
      );
  }
}

function Lamp({ state, showLabel = true }: { state: LampState; showLabel?: boolean }) {
  const meta = LAMP_META[state];
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={`inline-block h-2.5 w-2.5 rounded-full ${state !== "idle" ? "lamp-live" : ""}`}
        style={{ background: meta.color, boxShadow: `0 0 8px ${meta.color}` }}
      />
      {showLabel && (
        <span className="text-xs font-medium" style={{ color: meta.color }}>
          {meta.label}
        </span>
      )}
    </span>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const tasksQuery = useQuery({
    queryKey: ["tasks"],
    queryFn: () => api.listTasks({}),
  });
  const tasks = useMemo(() => tasksQuery.data?.tasks ?? [], [tasksQuery.data]);

  const [filter, setFilter] = useState<DepartmentKey | "all">("all");
  const [openDept, setOpenDept] = useState<DepartmentKey | null>(null);
  const [notice, setNotice] = useState("");

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["tasks"] });
  const fail = (verb: string) => (error: unknown) =>
    setNotice(`${verb}失败：${error instanceof Error ? error.message : "请再试一次"}`);

  const addTask = useMutation({
    mutationFn: (args: { title: string; note: string; department: DepartmentKey }) =>
      api.addTask({ ...args, status: "todo" }),
    onSuccess: (_data, args) => {
      setNotice(`已派给${deptOf(args.department).name}：「${args.title}」`);
      invalidate();
    },
    onError: fail("派活"),
  });
  const setStatus = useMutation({
    mutationFn: (args: { id: number; status: StatusKey }) => api.setTaskStatus(args),
    onSuccess: invalidate,
    onError: fail("改状态"),
  });
  const updateTask = useMutation({
    mutationFn: (args: {
      id: number;
      title: string;
      note: string;
      department: DepartmentKey;
      status: StatusKey;
    }) => api.updateTask(args),
    onSuccess: () => {
      setNotice("任务卡已更新。");
      invalidate();
    },
    onError: fail("保存"),
  });
  const deleteTask = useMutation({
    mutationFn: (id: number) => api.deleteTask({ id }),
    onSuccess: () => {
      setNotice("任务卡已删除。");
      invalidate();
    },
    onError: fail("删除"),
  });

  const counts = useMemo(() => {
    const c: Record<StatusKey, number> = { todo: 0, doing: 0, confirm: 0, done: 0 };
    for (const t of tasks) c[t.status] += 1;
    return c;
  }, [tasks]);

  const visibleTasks = filter === "all" ? tasks : tasks.filter((t) => t.department === filter);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-6xl px-4 pb-10">
        {/* 总调度台 */}
        <section className="armor mt-4 px-4 py-5 sm:px-6">
          <div className="flex items-center gap-4">
            <MechaPanda size={92} />
            <div className="min-w-0">
              <p className="text-xs tracking-[0.3em] text-[var(--accent)]">总调度台 · 瓜皮坐镇</p>
              <h1 className="mt-1 text-2xl font-bold tracking-wide">机甲熊猫办公室</h1>
              <p className="mt-1 text-sm text-[var(--dim)]">
                主人好。七个部门都在岗，状态灯看任务卡说话，派活往下填就行。
              </p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
            <StatBox label="进行中" value={counts.doing} color={STATUS_META.doing.color} />
            <StatBox label="待主人确认" value={counts.confirm} color={STATUS_META.confirm.color} />
            <StatBox label="已完成" value={counts.done} color={STATUS_META.done.color} />
          </div>
        </section>
        <div className="hazard h-1.5 opacity-70" aria-hidden />

        {/* 派活入口 */}
        <DispatchForm
          pending={addTask.isPending}
          onSubmit={(title, note, department) => addTask.mutate({ title, note, department })}
        />
        {notice && (
          <p role="status" className="mt-3 text-sm text-[var(--accent)]">
            {notice}
          </p>
        )}

        {/* 部门房 */}
        <h2 className="mt-8 text-lg font-bold tracking-wide">办公室楼层</h2>
        <p className="mt-0.5 text-sm text-[var(--dim)]">点一间房，看它的职责，也能直接给它派活。</p>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          {DEPARTMENTS.map((dept) => {
            const deptTasks =
              dept.key === "dispatch" ? tasks : tasks.filter((t) => t.department === dept.key);
            const open = deptTasks.filter((t) => t.status !== "done").length;
            return (
              <button
                key={dept.key}
                type="button"
                onClick={() => setOpenDept(dept.key)}
                aria-label={`打开${dept.name}`}
                className={`armor px-3.5 py-3.5 text-left transition-colors hover:border-[var(--accent)] ${
                  dept.key === "dispatch" ? "col-span-2 lg:col-span-1" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  {dept.key === "dispatch" ? (
                    <MechaPanda size={40} />
                  ) : (
                    <DeptIcon dept={dept.key} size={34} />
                  )}
                  <Lamp state={lampFor(deptTasks)} />
                </div>
                <p className="mt-2 font-semibold leading-snug">{dept.name}</p>
                <p className="mt-0.5 text-xs text-[var(--dim)]">{dept.floor}</p>
                <p className="mt-1.5 text-xs text-[var(--dim)]">
                  {dept.key === "dispatch"
                    ? `全办公室未结 ${open} 件`
                    : open > 0
                      ? `手头未结 ${open} 件`
                      : "手头没活"}
                </p>
              </button>
            );
          })}
        </div>

        {/* 任务看板 */}
        <div className="mt-8 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold tracking-wide">任务看板</h2>
            <p className="mt-0.5 text-sm text-[var(--dim)]">改状态、编辑、删除都直接存，刷新不丢。</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="按部门筛选">
          <FilterChip
            label="全部部门"
            active={filter === "all"}
            onClick={() => setFilter("all")}
          />
          {DEPARTMENTS.map((d) => (
            <FilterChip
              key={d.key}
              label={d.short}
              active={filter === d.key}
              onClick={() => setFilter(d.key)}
            />
          ))}
        </div>

        {tasksQuery.isPending ? (
          <p className="mt-6 text-sm text-[var(--dim)]">瓜皮正在开门……</p>
        ) : tasksQuery.error ? (
          <div className="mt-6">
            <p className="text-sm text-[var(--amber)]">任务卡没读出来，办公室门卡住了。</p>
            <button
              type="button"
              onClick={() => tasksQuery.refetch()}
              className="mt-2 border border-[var(--border)] px-4 py-2 text-sm"
            >
              再试一次
            </button>
          </div>
        ) : (
          <div className="mt-4 grid gap-5 lg:grid-cols-4 lg:gap-3">
            {STATUS_ORDER.map((status) => {
              const column = visibleTasks.filter((t) => t.status === status);
              return (
                <section key={status} aria-label={`${STATUS_META[status].label}列`}>
                  <h3
                    className="flex items-center gap-2 border-b-2 pb-1.5 text-sm font-bold tracking-widest"
                    style={{ borderColor: STATUS_META[status].color, color: STATUS_META[status].color }}
                  >
                    {STATUS_META[status].label}
                    <span className="tabular-nums text-[var(--dim)]">{column.length}</span>
                  </h3>
                  <div className="mt-2.5 flex flex-col gap-2.5">
                    {column.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onStatus={(s) => setStatus.mutate({ id: task.id, status: s })}
                        onSave={(args) => updateTask.mutate(args)}
                        onDelete={() => deleteTask.mutate(task.id)}
                        saving={updateTask.isPending}
                      />
                    ))}
                    {column.length === 0 && (
                      <p className="border border-dashed border-[var(--border)] px-3 py-4 text-center text-xs text-[var(--dim)]">
                        这一列空着
                      </p>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>

      {openDept && (
        <DeptSheet
          dept={deptOf(openDept)}
          tasks={openDept === "dispatch" ? tasks : tasks.filter((t) => t.department === openDept)}
          pending={addTask.isPending}
          onClose={() => setOpenDept(null)}
          onAssign={(title) => addTask.mutate({ title, note: "", department: openDept })}
          onFilter={() => {
            setFilter(openDept);
            setOpenDept(null);
          }}
        />
      )}
    </div>
  );
}

function StatBox({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="border border-[var(--border)] bg-[rgba(11,14,19,0.55)] px-3 py-2.5 text-center">
      <p className="text-3xl font-bold tabular-nums" style={{ color }}>
        {value}
      </p>
      <p className="mt-0.5 text-xs tracking-widest text-[var(--dim)]">{label}</p>
    </div>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`border px-3 py-1.5 text-sm ${
        active
          ? "border-[var(--accent)] bg-[rgba(34,211,238,0.14)] text-[var(--accent)]"
          : "border-[var(--border)] text-[var(--dim)]"
      }`}
    >
      {label}
    </button>
  );
}

function DispatchForm({
  pending,
  onSubmit,
}: {
  pending: boolean;
  onSubmit: (title: string, note: string, department: DepartmentKey) => void;
}) {
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [department, setDepartment] = useState<DepartmentKey>("dispatch");
  const [error, setError] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError("先写一句要派的活，主人。");
      return;
    }
    setError("");
    onSubmit(title.trim(), note.trim(), department);
    setTitle("");
    setNote("");
  };

  return (
    <form onSubmit={submit} className="armor mt-4 px-4 py-4 sm:px-5" aria-label="派活入口">
      <p className="text-sm font-bold tracking-widest text-[var(--accent)]">派活</p>
      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
        <input
          {...FIELDS.addTask.title}
          aria-label="任务内容"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="一句话任务，比如：给新项目想三个选题"
          className="min-w-0 flex-1 border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-base text-[var(--text)] placeholder:text-[var(--dim)]"
        />
        <select
          aria-label="指派部门"
          value={department}
          onChange={(e) => setDepartment(e.target.value as DepartmentKey)}
          className="border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-base text-[var(--text)]"
        >
          {DEPARTMENTS.map((d) => (
            <option key={d.key} value={d.key}>
              {d.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={pending}
          className="bg-[var(--accent)] px-6 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50"
        >
          {pending ? "派活中…" : "派活"}
        </button>
      </div>
      <input
        {...FIELDS.addTask.note}
        aria-label="备注（可选）"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="备注（可选）：背景、截止时间、卡在哪"
        className="mt-2 w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--dim)]"
      />
      {error && (
        <p role="alert" className="mt-2 text-sm text-[var(--amber)]">
          {error}
        </p>
      )}
    </form>
  );
}

function TaskCard({
  task,
  onStatus,
  onSave,
  onDelete,
  saving,
}: {
  task: Task;
  onStatus: (status: StatusKey) => void;
  onSave: (args: {
    id: number;
    title: string;
    note: string;
    department: DepartmentKey;
    status: StatusKey;
  }) => void;
  onDelete: () => void;
  saving: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [note, setNote] = useState(task.note);
  const [department, setDepartment] = useState<DepartmentKey>(task.department);
  const [status, setStatusLocal] = useState<StatusKey>(task.status);
  const [error, setError] = useState("");

  const startEdit = () => {
    setTitle(task.title);
    setNote(task.note);
    setDepartment(task.department);
    setStatusLocal(task.status);
    setError("");
    setEditing(true);
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError("任务内容不能为空。");
      return;
    }
    onSave({ id: task.id, title: title.trim(), note: note.trim(), department, status });
    setEditing(false);
  };

  if (editing) {
    return (
      <form onSubmit={save} className="armor px-3.5 py-3" aria-label={`编辑任务 ${task.title}`}>
        <input
          {...FIELDS.updateTask.title}
          aria-label="任务内容"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-base"
        />
        <textarea
          {...FIELDS.updateTask.note}
          aria-label="备注"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          placeholder="备注"
          className="mt-2 w-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm"
        />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <select
            aria-label="指派部门"
            value={department}
            onChange={(e) => setDepartment(e.target.value as DepartmentKey)}
            className="border border-[var(--border)] bg-[var(--bg)] px-2 py-2 text-sm"
          >
            {DEPARTMENTS.map((d) => (
              <option key={d.key} value={d.key}>
                {d.short}
              </option>
            ))}
          </select>
          <select
            aria-label="任务状态"
            value={status}
            onChange={(e) => setStatusLocal(e.target.value as StatusKey)}
            className="border border-[var(--border)] bg-[var(--bg)] px-2 py-2 text-sm"
          >
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </select>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm text-[var(--amber)]">
            {error}
          </p>
        )}
        <div className="mt-2.5 flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)] disabled:opacity-50"
          >
            保存
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="border border-[var(--border)] px-4 py-2 text-sm text-[var(--dim)]"
          >
            取消
          </button>
        </div>
      </form>
    );
  }

  return (
    <article className="armor px-3.5 py-3">
      <p className={`font-semibold leading-snug ${task.status === "done" ? "text-[var(--dim)]" : ""}`}>
        {task.title}
      </p>
      <p className="mt-1 inline-block border border-[var(--border)] px-1.5 py-0.5 text-xs text-[var(--accent)]">
        {deptOf(task.department).short}
      </p>
      {task.note && <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">{task.note}</p>}
      <div className="mt-2.5 flex items-center gap-1.5">
        <select
          aria-label={`${task.title} 的状态`}
          value={task.status}
          onChange={(e) => onStatus(e.target.value as StatusKey)}
          className="min-w-0 flex-1 border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm"
          style={{ color: STATUS_META[task.status].color }}
        >
          {STATUS_ORDER.map((s) => (
            <option key={s} value={s}>
              {STATUS_META[s].label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={startEdit}
          aria-label={`编辑 ${task.title}`}
          className="border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--dim)]"
        >
          编辑
        </button>
        {confirmDelete ? (
          <button
            type="button"
            onClick={onDelete}
            aria-label={`确认删除 ${task.title}`}
            className="border border-[#f87171] px-3 py-1.5 text-sm font-bold text-[#f87171]"
          >
            真删？
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label={`删除 ${task.title}`}
            className="border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--dim)]"
          >
            删除
          </button>
        )}
      </div>
    </article>
  );
}

function DeptSheet({
  dept,
  tasks,
  pending,
  onClose,
  onAssign,
  onFilter,
}: {
  dept: Department;
  tasks: Task[];
  pending: boolean;
  onClose: () => void;
  onAssign: (title: string) => void;
  onFilter: () => void;
}) {
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const open = tasks.filter((t) => t.status !== "done");
  const done = tasks.filter((t) => t.status === "done");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError("先写一句要派的活。");
      return;
    }
    setError("");
    onAssign(title.trim());
    setTitle("");
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end bg-black/70 sm:items-center sm:justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={dept.name}
      onClick={onClose}
    >
      <div
        className="armor max-h-[88vh] w-full overflow-y-auto px-5 py-5 pb-safe sm:max-w-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {dept.key === "dispatch" ? (
              <MechaPanda size={52} />
            ) : (
              <DeptIcon dept={dept.key} size={44} />
            )}
            <div>
              <h3 className="text-lg font-bold">{dept.name}</h3>
              <p className="text-xs text-[var(--dim)]">{dept.floor}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--dim)]"
          >
            关闭
          </button>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <span className="text-sm text-[var(--dim)]">当前状态</span>
          <Lamp state={lampFor(tasks)} />
        </div>
        <p className="mt-2 leading-relaxed text-[var(--dim)]">{dept.duty}</p>

        <h4 className="mt-4 text-sm font-bold tracking-widest text-[var(--accent)]">
          {dept.key === "dispatch" ? "全办公室未结的活" : "手头的活"}
        </h4>
        {open.length === 0 ? (
          <p className="mt-1.5 text-sm text-[var(--dim)]">没活，闲着呢。主人派一个？</p>
        ) : (
          <ul className="mt-1.5 flex flex-col gap-1.5">
            {open.map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between gap-2 border border-[var(--border)] px-3 py-2"
              >
                <span className="min-w-0 text-sm">{t.title}</span>
                <span
                  className="shrink-0 text-xs font-medium"
                  style={{ color: STATUS_META[t.status].color }}
                >
                  {STATUS_META[t.status].label}
                </span>
              </li>
            ))}
          </ul>
        )}
        {done.length > 0 && (
          <p className="mt-2 text-xs text-[var(--dim)]">已办结 {done.length} 件。</p>
        )}

        <form onSubmit={submit} className="mt-4" aria-label={`给${dept.name}派活`}>
          <label htmlFor="dept-assign" className="text-sm font-bold tracking-widest text-[var(--accent)]">
            给它派活
          </label>
          <div className="mt-2 flex gap-2">
            <input
              {...FIELDS.addTask.title}
              id="dept-assign"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="一句话任务"
              className="min-w-0 flex-1 border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-base placeholder:text-[var(--dim)]"
            />
            <button
              type="submit"
              disabled={pending}
              className="bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50"
            >
              派活
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-sm text-[var(--amber)]">
              {error}
            </p>
          )}
        </form>

        {dept.key !== "dispatch" && (
          <button
            type="button"
            onClick={onFilter}
            className="mt-4 w-full border border-[var(--border)] px-4 py-2.5 text-sm text-[var(--dim)]"
          >
            在看板上只看{dept.name}的卡
          </button>
        )}
      </div>
    </div>
  );
}
