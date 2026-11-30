import { POSTGREST_URL } from './site-config';

export interface PostgrestResponse<T = Record<string, unknown>> {
  data: T | null;
  error: { message: string; code?: string } | null;
  count: number | null;
}

type OrderSpec = { column: string; ascending: boolean };

class PostgrestSelectBuilder<T = Record<string, unknown>[]>
  implements PromiseLike<PostgrestResponse<T>>
{
  private readonly params: [string, string][] = [];
  private readonly orders: OrderSpec[] = [];
  private isSingle = false;
  private isMaybeSingle = false;
  private countExact = false;

  constructor(
    private readonly baseUrl: string,
    private readonly table: string,
    columns = '*',
    options?: { count?: 'exact' },
  ) {
    this.params.push(['select', columns]);
    if (options?.count === 'exact') this.countExact = true;
  }

  eq(col: string, val: unknown) {
    this.params.push([col, `eq.${String(val)}`]);
    return this;
  }

  neq(col: string, val: unknown) {
    this.params.push([col, `neq.${String(val)}`]);
    return this;
  }

  gt(col: string, val: unknown) {
    this.params.push([col, `gt.${String(val)}`]);
    return this;
  }

  gte(col: string, val: unknown) {
    this.params.push([col, `gte.${String(val)}`]);
    return this;
  }

  lt(col: string, val: unknown) {
    this.params.push([col, `lt.${String(val)}`]);
    return this;
  }

  lte(col: string, val: unknown) {
    this.params.push([col, `lte.${String(val)}`]);
    return this;
  }

  ilike(col: string, pattern: string) {
    this.params.push([col, `ilike.${pattern}`]);
    return this;
  }

  in(col: string, values: unknown[]) {
    const encoded = values.map((v) => String(v)).join(',');
    this.params.push([col, `in.(${encoded})`]);
    return this;
  }

  not(col: string, op: string, val: unknown) {
    this.params.push([col, `not.${op}.${String(val)}`]);
    return this;
  }

  or(expr: string) {
    this.params.push(['or', `(${expr})`]);
    return this;
  }

  order(column: string, opts?: { ascending?: boolean }) {
    this.orders.push({ column, ascending: opts?.ascending !== false });
    return this;
  }

  limit(n: number) {
    this.params.push(['limit', String(n)]);
    return this;
  }

  range(from: number, to: number) {
    this.params.push(['offset', String(from)]);
    this.params.push(['limit', String(Math.max(1, to - from + 1))]);
    return this;
  }

  single<R = Record<string, unknown>>() {
    this.isSingle = true;
    return this as unknown as PostgrestSelectBuilder<R>;
  }

  maybeSingle<R = Record<string, unknown>>() {
    this.isMaybeSingle = true;
    return this as unknown as PostgrestSelectBuilder<R>;
  }

  private async execute(): Promise<PostgrestResponse<T>> {
    try {
      const sp = new URLSearchParams();
      for (const [k, v] of this.params) sp.append(k, v);
      if (this.orders.length > 0) {
        sp.set(
          'order',
          this.orders.map((o) => `${o.column}.${o.ascending ? 'asc' : 'desc'}`).join(','),
        );
      }
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (this.countExact) headers['Prefer'] = 'count=exact';
      if (this.isSingle || this.isMaybeSingle) headers['Accept'] = 'application/vnd.pgrst.object+json';

      const res = await fetch(`${this.baseUrl}/rest/v1/${this.table}?${sp.toString()}`, {
        headers,
        signal: AbortSignal.timeout(10_000),
      });

      const contentRange = res.headers.get('content-range');
      const total = contentRange?.includes('/') ? Number(contentRange.split('/')[1]) : null;
      const count = total !== null && !Number.isNaN(total) ? total : null;

      if (!res.ok) {
        if (this.isMaybeSingle && res.status === 406) {
          return { data: null, error: null, count: 0 };
        }
        return { data: null, error: { message: `HTTP ${res.status}`, code: String(res.status) }, count };
      }
      const data = (await res.json()) as T;
      return { data, error: null, count };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network request failed';
      return { data: null, error: { message: msg }, count: null };
    }
  }

  then<TResult1 = PostgrestResponse<T>, TResult2 = never>(
    onfulfilled?: ((value: PostgrestResponse<T>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

export function createReadOnlyPostgrestClient(baseUrl: string = POSTGREST_URL) {
  return {
    from(table: string) {
      return {
        select<R = Record<string, unknown>[]>(columns = '*', options?: { count?: 'exact' }) {
          return new PostgrestSelectBuilder<R>(baseUrl, table, columns, options);
        },
      };
    },
    async rpc<T = unknown>(fnName: string, body: Record<string, unknown> = {}): Promise<PostgrestResponse<T>> {
      try {
        const res = await fetch(`${baseUrl}/rest/v1/rpc/${fnName}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(10_000),
        });
        if (!res.ok) {
          return { data: null, error: { message: `RPC ${fnName} HTTP ${res.status}` }, count: null };
        }
        const data = (await res.json()) as T;
        return { data, error: null, count: null };
      } catch (err) {
        return {
          data: null,
          error: { message: err instanceof Error ? err.message : 'RPC error' },
          count: null,
        };
      }
    },
  };
}
