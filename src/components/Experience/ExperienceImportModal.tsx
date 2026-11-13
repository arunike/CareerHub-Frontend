import React from 'react';
import { Upload, type UploadProps } from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import Modal from '../modals/MobileModal';

const { Dragger } = Upload;

type Props = {
  open: boolean;
  onClose: () => void;
  importProps: UploadProps;
};

const ExperienceImportModal: React.FC<Props> = ({ open, onClose, importProps }) => (
  <Modal title="Import Experiences" open={open} onCancel={onClose} footer={null} destroyOnClose>
    <Dragger {...importProps}>
      <p className="ant-upload-drag-icon">
        <InboxOutlined />
      </p>
      <p className="ant-upload-text">Click or drag an export file here to import everything back</p>
      <p className="ant-upload-hint">
        Supports JSON, CSV, and XLSX. JSON is best for the most complete round-trip, including
        logos, linked offer snapshots, team history, and schedule phases.
      </p>
    </Dragger>
  </Modal>
);

export default ExperienceImportModal;
