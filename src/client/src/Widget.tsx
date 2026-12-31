// Widget: what needs 主人, at a glance — tasks waiting on his confirmation
// first, then what's in progress.

import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { widgetId } from "./spaceTarget";
import { List, WidgetFrame } from "./widget-kit";

const STATUS_LABEL: Record<string, string> = {
  todo: "待办",
  doing: "进行中",
  confirm: "待确认",
  done: "已完成",
};

export function Widget() {
  const tasksQuery = useQuery({
    queryKey: ["tasks"],
    queryFn: () => api.listTasks({}),
  });
  const tasks = tasksQuery.data?.tasks ?? [];
  const confirm = tasks.filter((t) => t.status === "confirm");
  const doing = tasks.filter((t) => t.status === "doing");
  const todo = tasks.filter((t) => t.status === "todo");
  const items = [...confirm, ...doing, ...todo].map((t) => ({
    id: String(t.id),
    title: t.title.length > 13 ? `${t.title.slice(0, 13)}…` : t.title,
    detail: STATUS_LABEL[t.status] ?? t.status,
  }));

  return (
    <WidgetFrame surface>
      <div data-widget={widgetId ?? "default"} style={{ display: "contents" }}>
        <List
          title="瓜皮办公室"
          tag={
            tasksQuery.isPending
              ? "开门中"
              : confirm.length > 0
                ? `${confirm.length} 件等主人`
                : "不用主人出手"
          }
          items={items}
          empty={tasksQuery.isPending ? "瓜皮正在开门……" : "办公室没活，瓜皮闲着"}
        />
      </div>
    </WidgetFrame>
  );
}
