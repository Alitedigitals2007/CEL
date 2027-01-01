import type { Metadata } from "next";
import { Settings } from "lucide-react";
import { requirePermissionPage } from "@/lib/auth/session";
import { listCompetitionSettings } from "@/lib/admin/admin-service";
import { DeleteSettingButton, SettingForm } from "@/components/admin/admin-setting-forms";
import { EmptyState, Table, TableWrap, Td, Th } from "@/components/ui/feedback";
import { formatDateTime } from "@/lib/datetime";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Platform Settings" };

export default async function AdminSettingsPage() {
  await requirePermissionPage("settings.manage");
  const settings = await listCompetitionSettings();

  return (
    <div className="space-y-7">
      <div>
        <p className="eyebrow">Platform</p>
        <h1 className="heading-display mt-2 text-3xl font-bold text-ink sm:text-4xl">Platform Settings</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Global competition settings. Season-specific settings stay in the Season Setup Wizard.
        </p>
      </div>

      {settings.length === 0 ? (
        <EmptyState icon={<Settings className="size-5" aria-hidden="true" />} title="No platform settings yet" />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Key</Th>
                <Th>Value</Th>
                <Th>Updated</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {settings.map((setting) => (
                <tr key={setting.key} className="transition-colors hover:bg-white/[0.02]">
                  <Td>
                    <code className="text-[0.68rem] text-faint">{setting.key}</code>
                  </Td>
                  <Td className="max-w-md break-all text-xs text-muted">
                    {JSON.stringify(setting.value)}
                  </Td>
                  <Td className="whitespace-nowrap text-xs text-muted">
                    {formatDateTime(setting.updatedAt)}
                  </Td>
                  <Td className="text-right">
                    <DeleteSettingButton settingKey={setting.key} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      )}

      <SettingForm />
    </div>
  );
}
