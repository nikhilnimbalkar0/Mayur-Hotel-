import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { KitchenSettings } from '@/types';

interface KitchenSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: KitchenSettings;
  onSave: (patch: Partial<KitchenSettings>) => Promise<void>;
}

export function KitchenSettingsDialog({
  open,
  onOpenChange,
  settings,
  onSave,
}: KitchenSettingsDialogProps) {
  const [normalMax, setNormalMax] = useState(String(settings.normalMaxMinutes));
  const [delayedMax, setDelayedMax] = useState(String(settings.delayedMaxMinutes));

  useEffect(() => {
    if (!open) return;
    setNormalMax(String(settings.normalMaxMinutes));
    setDelayedMax(String(settings.delayedMaxMinutes));
  }, [open, settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Math.max(1, Number(normalMax) || 15);
    const d = Math.max(n + 1, Number(delayedMax) || 25);
    await onSave({ normalMaxMinutes: n, delayedMaxMinutes: d });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Kitchen Delay Thresholds (Demo)</DialogTitle>
          <DialogDescription>
            Demo preparation-time thresholds stored locally for KDS priority badges.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#57534E]">
              Normal Limit (minutes)
            </label>
            <Input
              type="number"
              min={1}
              value={normalMax}
              onChange={(e) => setNormalMax(e.target.value)}
            />
            <p className="mt-1 text-[11px] text-[#78716C]">
              Orders under this limit show as Normal.
            </p>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#57534E]">
              Delayed Limit (minutes)
            </label>
            <Input
              type="number"
              min={2}
              value={delayedMax}
              onChange={(e) => setDelayedMax(e.target.value)}
            />
            <p className="mt-1 text-[11px] text-[#78716C]">
              Orders above this limit show as Critical.
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Thresholds</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
