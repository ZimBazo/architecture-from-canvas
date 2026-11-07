import { Gear } from '@phosphor-icons/react';
import { useId, useState } from 'react';
import { useStore } from '../store';
import type { PlatformPreset, Project } from '../types';
import { btnPrimary, btnSecondary, cx, fieldLabel, inputCls, Modal } from './ui';
import { PlatformPicker } from './PlatformPicker';

/** Форма живёт внутри Modal и монтируется только при открытии —
 * начальное состояние берётся из props без useEffect-синхронизации (аудит 04, F15). */
function ProjectSettingsForm({
  project,
  onClose,
  onSave,
}: {
  project: Project;
  onClose: () => void;
  onSave: (patch: {
    name: string;
    goal: string;
    platform: PlatformPreset;
    existingSystemNote?: string;
  }) => void;
}) {
  const [name, setName] = useState(project.name);
  const [goal, setGoal] = useState(project.goal);
  const [platform, setPlatform] = useState<PlatformPreset>(project.platform);
  const [existingSystemNote, setExistingSystemNote] = useState(project.existingSystemNote ?? '');

  const nameFieldId = useId();
  const goalFieldId = useId();
  const noteFieldId = useId();

  return (
    <div className="grid min-w-0 gap-4">
      <div className="min-w-0">
        <label htmlFor={nameFieldId} className={fieldLabel}>
          Название
        </label>
        <input
          id={nameFieldId}
          className={inputCls}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Например: Трекер привычек"
        />
      </div>

      <div className="min-w-0">
        <label htmlFor={goalFieldId} className={fieldLabel}>
          Идея простыми словами
        </label>
        <textarea
          id={goalFieldId}
          className={cx(inputCls, 'min-h-24 resize-y')}
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder="О чём этот проект? Что человек сможет с его помощью делать?"
        />
      </div>

      <div className="min-w-0">
        <div className={fieldLabel}>Что за программа?</div>
        <PlatformPicker value={platform} onChange={setPlatform} />
      </div>

      <div className="min-w-0">
        <label htmlFor={noteFieldId} className={fieldLabel}>
          Существующая система{' '}
          <span className="font-normal text-zinc-500">(если проект уже есть вне ArchCanvas)</span>
        </label>
        <textarea
          id={noteFieldId}
          className={cx(inputCls, 'min-h-20 resize-y')}
          value={existingSystemNote}
          onChange={(e) => setExistingSystemNote(e.target.value)}
          placeholder="Например: «Уже есть бот в Telegram, который принимает уроки. Нужна только часть с отчётами»"
        />
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className={btnSecondary} onClick={onClose}>
          Отмена
        </button>
        <button
          type="button"
          className={btnPrimary}
          onClick={() => {
            onSave({
              name: name.trim() || 'Новый проект',
              goal: goal.trim(),
              platform,
              ...(existingSystemNote.trim()
                ? { existingSystemNote: existingSystemNote.trim() }
                : { existingSystemNote: undefined }),
            });
          }}
        >
          Сохранить
        </button>
      </div>
    </div>
  );
}

export function ProjectSettingsModal({
  projectId,
  open,
  onClose,
}: {
  projectId: string;
  open: boolean;
  onClose: () => void;
}) {
  const project = useStore((s) => s.projects[projectId]);
  const updateProject = useStore((s) => s.updateProject);

  if (!project) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <>
          <Gear size={18} className="text-zinc-500" /> Настройки проекта
        </>
      }
    >
      {open && (
        <ProjectSettingsForm
          project={project}
          onClose={onClose}
          onSave={(patch) => {
            updateProject(projectId, patch);
            onClose();
          }}
        />
      )}
    </Modal>
  );
}
