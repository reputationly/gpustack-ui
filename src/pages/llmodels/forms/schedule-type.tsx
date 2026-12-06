import {
  LabelSelector,
  LabelSelectorProvider,
  Cascader as SealCascader,
  Select as SealSelect,
  TooltipList,
  useAppUtils
} from '@gpustack/core-ui';
import { useIntl } from '@umijs/max';
import { Form, InputNumber } from 'antd';
import _ from 'lodash';
import React from 'react';
import styled from 'styled-components';
import GPUCard from '../components/gpu-card';
import {
  placementStrategyOptions,
  scheduleList,
  ScheduleValueMap
} from '../config';
import { useFormContext } from '../config/form-context';
import { FormData } from '../config/types';
import { backendOptionsMap } from '../constants/backend-parameters';
import '../style/gpu-selector.less';

const InputWrapper = styled.div`
  padding: 8px 4px;
`;

const placementStrategyTips = [
  {
    title: 'Spread',
    tips: 'resources.form.spread.tips'
  },
  {
    title: 'Binpack',
    tips: 'resources.form.binpack.tips'
  }
];

const scheduleTypeTips = [
  {
    title: {
      text: 'models.form.scheduletype.auto',
      locale: true
    },
    tips: 'models.form.scheduletype.auto.tips'
  },
  {
    title: {
      text: 'models.form.scheduletype.manual',
      locale: true
    },
    tips: 'models.form.scheduletype.manual.tips'
  }
];

const GPUsPerReplicaTips = [
  {
    title: {
      text: 'common.options.auto',
      locale: true
    },
    tips: 'models.form.gpusAllocationType.auto.tips'
  }
];

// 「宿主内存需求」的说明文案。GPUStack 对 profile 后端默认只记 2 GiB RAM，
// 与实际差 1~90 倍：填小了不会报错，而是模型加载时被内核 OOM 杀掉，
// 界面上只看到「一直 starting」。所以这里必须写清后果和实测参考值。
const RAMClaimTips = [
  {
    title: { text: '留空 = GPUStack 默认 2 GiB' },
    tips: 'default.ram.claim.tips'
  },
  {
    title: { text: '填小了不会报错' },
    tips: 'ram.claim.too.small.tips'
  },
  {
    title: { text: '实测参考（GiB）' },
    tips: 'ram.claim.reference.tips'
  }
];

const ScheduleTypeForm: React.FC = () => {
  const intl = useIntl();
  const {
    onValuesChange,
    action,
    gpuOptions,
    workerLabelOptions,
    clearCacheFormValues,
    initialValues
  } = useFormContext();
  const { getRuleMessage } = useAppUtils();
  const form = Form.useFormInstance();
  const scheduleType = Form.useWatch('scheduleType', form);
  const GPUsPerReplicas = Form.useWatch(
    ['gpu_selector', 'gpus_per_replica'],
    form
  );
  const RAMClaimGib = Form.useWatch('ram_claim_gib', form);

  const handleScheduleTypeChange = async (value: string) => {
    await new Promise((resolve) => {
      setTimeout(resolve, 100);
    });

    if (value === ScheduleValueMap.Auto) {
      onValuesChange?.({}, form.getFieldsValue());
    } else if (value === ScheduleValueMap.Manual) {
      form.setFieldValue('gpu_selector', {
        gpu_ids: [],
        gpus_per_replica: null
      });
    }
  };

  const handleGpusPerReplicasChange = (val: string | number | null) => {
    if (val === null) {
      form.setFieldValue(['gpu_selector', 'gpus_per_replica'], null);
    } else {
      form.setFieldValue(['gpu_selector', 'gpus_per_replica'], val);
    }

    onValuesChange?.({}, form.getFieldsValue());
  };

  const handleGpuSelectorChange = (value: any[]) => {
    if (value.length > 0) {
      onValuesChange?.({}, form.getFieldsValue());
    } else {
      clearCacheFormValues?.();
    }
  };

  const onSelectorChange = (field: string, allowEmpty?: boolean) => {
    const workerSelector = form.getFieldValue(field);
    // check if all keys have values
    const hasEmptyValue = _.some(_.keys(workerSelector), (k: string) => {
      return !workerSelector[k];
    });
    if (!hasEmptyValue || allowEmpty) {
      onValuesChange?.({}, form.getFieldsValue());
    }
  };

  const handleSelectorOnBlur = () => {
    onSelectorChange('worker_selector');
  };

  const handleDeleteWorkerSelector = (index: number) => {
    onValuesChange?.({}, form.getFieldsValue());
  };

  return (
    <>
      <Form.Item name="scheduleType" data-field="scheduleType">
        <SealSelect
          onChange={handleScheduleTypeChange}
          label={intl.formatMessage({ id: 'models.form.scheduletype' })}
          description={<TooltipList list={scheduleTypeTips}></TooltipList>}
          options={scheduleList}
        ></SealSelect>
      </Form.Item>
      {scheduleType === ScheduleValueMap.SpecificGPUType && (
        <>
          <Form.Item name={['gpu_selector', 'gpu_type']}>
            <SealSelect
              label={intl.formatMessage({ id: 'models.form.gpuType' })}
              options={[]}
            ></SealSelect>
          </Form.Item>
          <Form.Item name={['gpu_selector', 'gpu_count']}>
            <SealSelect
              label={intl.formatMessage({ id: 'models.form.gpuCount' })}
              options={[]}
            ></SealSelect>
          </Form.Item>
        </>
      )}
      {scheduleType === ScheduleValueMap.Manual &&
        !form.getFieldValue('fix_gpu_type') && (
          <>
            <Form.Item
              data-field="gpu_selector.gpu_ids"
              name={['gpu_selector', 'gpu_ids']}
              rules={[
                {
                  required: true,
                  message: getRuleMessage('select', 'models.form.gpuselector')
                }
              ]}
            >
              <SealCascader
                required
                showSearch
                expandTrigger="click"
                multiple={
                  form.getFieldValue('backend') !== backendOptionsMap.voxBox
                }
                classNames={{
                  popup: {
                    root: 'cascader-popup-wrapper gpu-selector'
                  }
                }}
                styles={{
                  popup: {
                    listItem: {
                      maxWidth: 'unset'
                    }
                  }
                }}
                maxTagCount={1}
                label={intl.formatMessage({ id: 'models.form.gpuselector' })}
                options={gpuOptions}
                showCheckedStrategy="SHOW_CHILD"
                value={form.getFieldValue(['gpu_selector', 'gpu_ids'])}
                optionNode={GPUCard}
                getPopupContainer={(triggerNode) => triggerNode.parentNode}
                notFoundContent={intl.formatMessage({
                  id: 'models.form.gpus.notfound'
                })}
                onChange={handleGpuSelectorChange}
              ></SealCascader>
            </Form.Item>
          </>
        )}
      {/* 每副本 GPU 数量对自动/手动都要有：自动调度只是不指定「哪几张卡」，
          不代表不需要「几张卡」。表单开了 preserve={false}，这个字段一旦不渲染，
          值就会从表单状态里被丢掉，保存时等于 null —— 多卡模型会被按 1 卡部署。 */}
      {(scheduleType === ScheduleValueMap.Manual ||
        scheduleType === ScheduleValueMap.Auto) &&
        !form.getFieldValue('fix_gpu_type') && (
          <>
              <Form.Item name={['gpu_selector', 'gpus_per_replica']}>
                <SealSelect
                  label={intl.formatMessage({
                    id: 'models.form.gpusperreplica'
                  })}
                  allowNull
                  options={[
                    {
                      label: intl.formatMessage({ id: 'common.options.auto' }),
                      value: null
                    },
                    { label: '1', value: 1 },
                    { label: '2', value: 2 },
                    { label: '4', value: 4 },
                    { label: '8', value: 8 },
                    { label: '16', value: 16 }
                  ]}
                  description={
                    <TooltipList list={GPUsPerReplicaTips}></TooltipList>
                  }
                  popupRender={(originNode) => (
                    <div>
                      {originNode}
                      <InputWrapper>
                        <InputNumber
                          min={1}
                          max={64}
                          step={1}
                          style={{ width: '100%' }}
                          defaultValue={
                            GPUsPerReplicas === -1 ? null : GPUsPerReplicas
                          }
                          placeholder={intl.formatMessage({
                            id: 'models.form.gpuPerReplica.tips'
                          })}
                          value={GPUsPerReplicas === -1 ? null : GPUsPerReplicas}
                          onChange={handleGpusPerReplicasChange}
                        />
                      </InputWrapper>
                    </div>
                  )}
                />
              </Form.Item>
            {/* 宿主内存需求：GPUStack 对这类 profile 后端默认只记 2 GiB RAM，
                与实际用量差 1~90 倍。填了它才会在调度阶段按真实内存筛选，
                否则内存不足不会排队（pending），而是容器起来加载权重时被 OOM 杀掉，
                界面上只看到「一直 starting」，看不出原因。 */}
            <Form.Item name="ram_claim_gib">
              <SealSelect
                label="宿主内存需求"
                allowNull
                options={[
                  {
                    label: intl.formatMessage({ id: 'common.options.auto' }),
                    value: null
                  },
                  { label: '8 GiB', value: 8 },
                  { label: '32 GiB', value: 32 },
                  { label: '64 GiB', value: 64 },
                  { label: '128 GiB', value: 128 },
                  { label: '192 GiB', value: 192 },
                  { label: '256 GiB', value: 256 }
                ]}
                description={
                  <TooltipList list={RAMClaimTips}></TooltipList>
                }
                popupRender={(originNode) => (
                  <div>
                    {originNode}
                    <InputWrapper>
                      <InputNumber
                        min={1}
                        max={1024}
                        step={8}
                        style={{ width: '100%' }}
                        placeholder="GiB"
                        value={RAMClaimGib === -1 ? null : RAMClaimGib}
                        onChange={(v) =>
                          form.setFieldValue('ram_claim_gib', v)
                        }
                      />
                    </InputWrapper>
                  </div>
                )}
              />
            </Form.Item>
          </>
        )}
      {scheduleType === ScheduleValueMap.Auto && (
        <>
          <Form.Item<FormData> name="placement_strategy">
            <SealSelect
              label={intl.formatMessage({
                id: 'resources.form.placementStrategy'
              })}
              options={placementStrategyOptions}
              description={
                <TooltipList list={placementStrategyTips}></TooltipList>
              }
            ></SealSelect>
          </Form.Item>
          <LabelSelectorProvider value={{ options: workerLabelOptions }}>
            <Form.Item<FormData>
              name="worker_selector"
              rules={[
                ({ getFieldValue }) => ({
                  validator(rule, value) {
                    if (
                      scheduleType === ScheduleValueMap.Auto &&
                      _.keys(value).length > 0
                    ) {
                      if (_.some(_.keys(value), (k: string) => !value[k])) {
                        return Promise.reject(
                          intl.formatMessage(
                            {
                              id: 'common.validate.value'
                            },
                            {
                              name: intl.formatMessage({
                                id: 'models.form.selector'
                              })
                            }
                          )
                        );
                      }
                    }
                    return Promise.resolve();
                  }
                })
              ]}
            >
              <LabelSelector
                isAutoComplete
                label={intl.formatMessage({
                  id: 'resources.form.workerSelector'
                })}
                onBlur={handleSelectorOnBlur}
                onDelete={handleDeleteWorkerSelector}
                description={
                  <span>
                    {intl.formatMessage({
                      id: 'resources.form.workerSelector.description'
                    })}
                  </span>
                }
              ></LabelSelector>
            </Form.Item>
          </LabelSelectorProvider>
        </>
      )}
    </>
  );
};

export default ScheduleTypeForm;
