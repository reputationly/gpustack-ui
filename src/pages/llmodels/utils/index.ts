import _ from 'lodash';
import { FormData } from '../config/types';
import { backendOptionsMap } from '../constants/backend-parameters';

// generate the gpu_selector field for form initial values, when eidting a model
export const generateGPUSelector = (data: any, gpuOptions: any[]) => {
  const gpu_ids = _.get(data, 'gpu_selector.gpu_ids', []);
  const gpus_per_replica = _.get(data, 'gpu_selector.gpus_per_replica', null);
  if (gpu_ids.length === 0) {
    // 没选具体 GPU（自动调度）不等于「不需要每副本卡数」：多卡模型（如 4 卡扩散）
    // 的 gpus_per_replica 必须原样回填，否则编辑一次就被清成 null，
    // 而 null 在调度器里等价于 1 卡，模型会按单卡布局起不来。
    return {
      gpu_selector: gpus_per_replica
        ? { gpu_ids: [], gpus_per_replica }
        : null
    };
  }

  const valueMap = new Map<string, string>();
  gpuOptions?.forEach((item) => {
    item.children?.forEach((child: any) => {
      valueMap.set(child.value, item.value);
    });
  });

  const gpuids: string[][] = gpu_ids
    .map((id: string) => {
      const parent = valueMap.get(id);
      return parent ? [parent, id] : null;
    })
    .filter(Boolean) as string[][];

  const result = data.backend === backendOptionsMap.voxBox ? gpuids[0] : gpuids;

  return {
    gpu_selector: {
      gpu_ids: result
    }
  };
};

/**
 * before submit the form, generate the gpu_selector field, and clear worker_selector if needed
 * @param data
 * @returns
 */
export const generateGPUIds = (data: FormData) => {
  const gpu_ids = _.get(data, 'gpu_selector.gpu_ids', []);
  const gpus_per_replica = data.gpu_selector?.gpus_per_replica || null;

  if (!gpu_ids.length) {
    // 自动调度（不指定具体 GPU）仍然要保留每副本卡数。
    // 以前这里直接回 gpu_selector: null，等于把 gpus_per_replica 一起丢掉：
    // 后端 set_model_gpus_per_replica 在没有 gpu_ids 时不会补这个值，
    // 调度器只会在 gpu_ids 非空时读它，于是 4 卡模型被当成 1 卡部署。
    return {
      gpu_selector: gpus_per_replica
        ? { gpu_ids: [], gpus_per_replica }
        : null,
      worker_selector: null
    };
  }

  const result = _.reduce(
    gpu_ids,
    (acc: string[], item: string | string[], index: number) => {
      if (Array.isArray(item)) {
        acc.push(item[1]);
      } else if (index === 1) {
        acc.push(item);
      }
      return acc;
    },
    []
  );

  return {
    gpu_selector: {
      gpu_ids: result || [],
      gpus_per_replica: data.gpu_selector?.gpus_per_replica || null
    },
    worker_selector: null
  };
};

/**
 * 「宿主内存需求」表单字段 <-> env.GPUSTACK_MODEL_RAM_CLAIM 的双向转换。
 *
 * 为什么要单独一个字段：这个值下发给调度器的是**字节数**（后端按字节比较），
 * 让人手填字节没人算得对；而调度页已有的 env 编辑器是通用键值对，填错单位
 * 后端只会静默退回 2 GiB —— 正是这个功能要修的那个坑。
 *
 * 后端约定（gpustack/policies/candidate_selectors/lightx2v_resource_fit_selector.py）：
 * 接受裸字节或 "192GiB"/"192G" 这类带单位的写法。这里统一发裸字节，
 * 省掉一处单位歧义。
 */
export const RAM_CLAIM_ENV_KEY = 'GPUSTACK_MODEL_RAM_CLAIM';
const GIB = 1024 ** 3;

/** 从 env 读回 GiB 整数；没设或读不出来返回 null（表单显示为空）。 */
export const ramClaimGibFromEnv = (env: Record<string, any> | undefined) => {
  const raw = env?.[RAM_CLAIM_ENV_KEY];
  if (raw === undefined || raw === null || raw === '') return null;
  const text = String(raw).trim().toUpperCase();
  const m = /^(\d+)(B|K|KB|KIB|M|MB|MIB|G|GB|GIB|T|TB|TIB)?$/.exec(
    text.replace(/\s/g, '')
  );
  if (!m) return null;
  const unit = m[2] || '';
  const factor: Record<string, number> = {
    '': 1,
    B: 1,
    K: 1024,
    KB: 1024,
    KIB: 1024,
    M: 1024 ** 2,
    MB: 1024 ** 2,
    MIB: 1024 ** 2,
    G: GIB,
    GB: GIB,
    GIB: GIB,
    T: 1024 ** 4,
    TB: 1024 ** 4,
    TIB: 1024 ** 4
  };
  const bytes = Number(m[1]) * (factor[unit] ?? 1);
  return Math.max(1, Math.round(bytes / GIB));
};

/** 把表单里的 GiB 写进 env（清空则删掉这个键，避免留一个 0 把调度坑死）。 */
export const applyRamClaimToEnv = (
  env: Record<string, any> | undefined,
  gib: number | null | undefined
) => {
  const next = { ...(env || {}) };
  if (gib === null || gib === undefined || Number.isNaN(Number(gib))) {
    delete next[RAM_CLAIM_ENV_KEY];
    return next;
  }
  next[RAM_CLAIM_ENV_KEY] = String(Math.round(Number(gib)) * GIB);
  return next;
};

export const calcTotalVram = (record: any) => {
  const vramInMain = _.sum(
    _.values(record.computed_resource_claim?.vram || {})
  );
  const vramInDistributed = _.sum(
    _.values(record.distributed_servers?.subordinate_workers || []).map(
      (item: any) => _.sum(_.values(item.computed_resource_claim?.vram || {}))
    )
  );
  return vramInMain + vramInDistributed;
};
