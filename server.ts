import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { createSeedDatabaseState } from './src/data/seedOrder600.ts';
import type {
  AppDatabaseState,
  FinalControlAssessment,
  NormativeVersion,
  OfficerProfile,
  SpecialStatusRecord,
} from './src/types/assessment.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'iiv_sport_control.json');

function ensureDb(): AppDatabaseState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedDatabaseState();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(raw) as AppDatabaseState;
  } catch {
    const seed = createSeedDatabaseState();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
}

function saveDb(state: AppDatabaseState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/state', (_req, res) => {
    const db = ensureDb();
    res.json(db);
  });

  // Create a new immutable normative version; archive previous active version cleanly
  app.post('/api/normative-versions', (req, res) => {
    const db = ensureDb();
    const payload = req.body as Partial<NormativeVersion>;

    if (
      !payload.versionLabel ||
      !payload.orderNumber ||
      !payload.orderDate ||
      !payload.effectiveFrom ||
      !Array.isArray(payload.physicalNormatives)
    ) {
      res.status(400).json({ error: 'Норматив версияси маълумотлари тўлиқ эмас.' });
      return;
    }

    if (payload.orderNumber !== '600-сон' || payload.orderDate !== '2025-10-10') {
      res.status(400).json({
        error: 'Ҳуқуқий асос фақат 2025 йил 10 октябрдаги 600-сон буйруқ бўлиши шарт.',
      });
      return;
    }

    // Close previous active version effectiveTo = day before new effectiveFrom (or effectiveFrom)
    const newStart = payload.effectiveFrom;
    const prevDate = new Date(`${newStart}T00:00:00`);
    prevDate.setDate(prevDate.getDate() - 1);
    const prevEndStr = Number.isNaN(prevDate.getTime())
      ? newStart
      : prevDate.toISOString().slice(0, 10);

    const updatedVersions: NormativeVersion[] = db.normativeVersions.map((v) => {
      if (v.status === 'active') {
        return {
          ...v,
          status: 'archived',
          effectiveTo: v.effectiveFrom <= prevEndStr ? prevEndStr : v.effectiveFrom,
        };
      }
      return v;
    });

    const newVersion: NormativeVersion = {
      id: `ver_600_${Date.now()}`,
      versionLabel: payload.versionLabel,
      orderNumber: payload.orderNumber,
      orderDate: payload.orderDate,
      targetSubject: 'active_officer',
      effectiveFrom: payload.effectiveFrom,
      effectiveTo: null,
      status: 'active',
      createdAt: new Date().toISOString(),
      createdBy: payload.createdBy || 'Тизим администратори',
      changeNote: payload.changeNote || 'Янги норматив таҳрири тасдиқланди.',
      ageGroups: payload.ageGroups ?? updatedVersions[0]?.ageGroups ?? [],
      physicalNormatives: payload.physicalNormatives.map((rule) => ({
        ...rule,
        effectiveFrom: payload.effectiveFrom!,
        effectiveTo: null,
      })),
      finalControlPolicy: payload.finalControlPolicy ?? updatedVersions[0].finalControlPolicy,
    };

    db.normativeVersions = [newVersion, ...updatedVersions];
    saveDb(db);
    res.status(201).json({ version: newVersion, state: db });
  });

  app.post('/api/officers', (req, res) => {
    const db = ensureDb();
    const payload = req.body as Partial<OfficerProfile>;
    if (
      !payload.fullName ||
      !payload.serviceId ||
      !payload.birthDate ||
      !payload.gender ||
      !payload.serviceCategory
    ) {
      res.status(400).json({ error: 'Ходим маълумотлари тўлиқ киритилмаган.' });
      return;
    }

    const newOfficer: OfficerProfile = {
      id: `off_${Date.now()}`,
      serviceId: payload.serviceId.trim(),
      fullName: payload.fullName.trim(),
      rank: (payload.rank || 'Лейтенант').trim(),
      department: (payload.department || 'Ҳудудий ИИБ').trim(),
      birthDate: payload.birthDate,
      gender: payload.gender,
      serviceCategory: payload.serviceCategory,
      isActiveOfficer: true,
    };

    db.officers = [newOfficer, ...db.officers];
    saveDb(db);
    res.status(201).json({ officer: newOfficer, state: db });
  });

  app.post('/api/special-statuses', (req, res) => {
    const db = ensureDb();
    const payload = req.body as Partial<SpecialStatusRecord>;
    if (
      !payload.officerId ||
      !payload.type ||
      !payload.physicalMode ||
      !payload.documentNumber ||
      !payload.validFrom ||
      !payload.validTo
    ) {
      res.status(400).json({ error: 'Алоҳида ҳолат реквизитлари тўлиқ эмас.' });
      return;
    }

    const record: SpecialStatusRecord = {
      id: `spec_${Date.now()}`,
      officerId: payload.officerId,
      type: payload.type,
      physicalMode: payload.physicalMode,
      documentNumber: payload.documentNumber.trim(),
      issuedBy: (payload.issuedBy || 'Тиббий комиссия / Буйруқ').trim(),
      validFrom: payload.validFrom,
      validTo: payload.validTo,
      notes: (payload.notes || '').trim(),
      active: true,
    };

    db.specialStatuses = [record, ...db.specialStatuses];
    saveDb(db);
    res.status(201).json({ specialStatus: record, state: db });
  });

  app.patch('/api/special-statuses/:id', (req, res) => {
    const db = ensureDb();
    const { id } = req.params;
    const { active } = req.body as { active?: boolean };
    const idx = db.specialStatuses.findIndex((s) => s.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Ёзув топилмади.' });
      return;
    }
    db.specialStatuses[idx] = {
      ...db.specialStatuses[idx],
      active: typeof active === 'boolean' ? active : !db.specialStatuses[idx].active,
    };
    saveDb(db);
    res.json({ specialStatus: db.specialStatuses[idx], state: db });
  });

  app.post('/api/assessments/final', (req, res) => {
    const db = ensureDb();
    const assessment = req.body as FinalControlAssessment;
    if (
      !assessment ||
      !assessment.officerId ||
      !assessment.normativeVersionId ||
      !assessment.physicalRecord
    ) {
      res.status(400).json({ error: 'Якуний назорат натижаси маълумотлари тўлиқ эмас.' });
      return;
    }

    if (assessment.gradeCode === 'blocked') {
      res.status(400).json({ error: 'Нормативлар тўлиқ эмас — баҳолашни сақлаш мумкин эмас.' });
      return;
    }

    if (!assessment.physicalRecord.exempted && assessment.physicalRecord.totalScore > 30) {
      res.status(400).json({ error: 'Жисмоний тайёргарлик балли 30 баллдан ошмаслиги шарт.' });
      return;
    }

    const version = db.normativeVersions.find((v) => v.id === assessment.normativeVersionId);
    if (!version) {
      res.status(400).json({ error: 'Боғланган норматив версияси топилмади.' });
      return;
    }

    const saved: FinalControlAssessment = {
      ...assessment,
      id: `fa_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };

    db.finalAssessments = [saved, ...db.finalAssessments];
    saveDb(db);
    res.status(201).json({ assessment: saved, state: db });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`IIV Sport Control server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
