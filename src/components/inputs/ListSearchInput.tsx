import { Input } from 'antd';
import { SearchOutlined } from '@ant-design/icons';

type Props = {
  value: string;
  onChange: (next: string) => void;
  // A placeholder is not a label, so it doubles as the accessible name.
  placeholder: string;
  className?: string;
  size?: 'middle' | 'large';
  onPressEnter?: () => void;
};

// One search field for every list, so Contacts, Events and Holidays cannot drift apart again.
const ListSearchInput = ({
  value,
  onChange,
  placeholder,
  className,
  size,
  onPressEnter,
}: Props) => (
  <Input
    allowClear
    prefix={<SearchOutlined className="text-slate-400 dark:text-ink-500" />}
    value={value}
    onChange={(event) => onChange(event.target.value)}
    onPressEnter={onPressEnter}
    placeholder={placeholder}
    aria-label={placeholder}
    size={size}
    className={className}
  />
);

export default ListSearchInput;
