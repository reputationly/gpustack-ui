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
