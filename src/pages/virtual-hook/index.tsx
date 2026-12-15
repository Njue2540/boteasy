import { observer } from 'mobx-react-lite';
import { useStore } from '@/hooks/useStore';
import VirtualHookPanel from './virtual-hook-panel';

const VirtualHookPage = observer(() => {
    const { dashboard } = useStore();
    return <VirtualHookPanel onOpenBotBuilder={() => dashboard.setActiveTab(1)} />;
});

export default VirtualHookPage;
