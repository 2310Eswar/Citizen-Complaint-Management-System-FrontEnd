import { describe, expect, it } from 'vitest';
import {
  buildImportSql,
  cleanWardName,
  decodeHtmlEntities,
  deduplicateFeatures,
  deriveWardNumber,
  normalizeGeometry,
  prepareImportPlan,
} from '../../../../scripts/import-wards.mjs';

const SAMPLE_POLYGON_UNCLOSED = {
  type: 'Polygon',
  coordinates: [
    [
      [80.27, 13.08],
      [80.28, 13.08],
      [80.28, 13.09],
      [80.27, 13.09],
    ],
  ],
};

describe('ward importer helpers', () => {
  it('cleans HTML entities and garbage fragments while keeping source_name raw', () => {
    expect(cleanWardName('Ward 222/Td & Gt;', '22')).toBe('Ward 222');
    expect(cleanWardName('Vellore & Amp; Saidapet', '34')).toBe('Vellore & Saidapet');
    expect(cleanWardName('Saidapet, &Amp; Thottapalayam', '30')).toBe('Saidapet, & Thottapalayam');
    expect(decodeHtmlEntities('North &Lt;East&Gt; &Quot;Zone&Quot;')).toBe('North <East> "Zone"');
    expect(cleanWardName('  /Td & Gt; ', '045')).toBe('Ward 45');
  });

  it('derives numeric ward numbers safely from wardcode strings', () => {
    expect(deriveWardNumber('1')).toBe(1);
    expect(deriveWardNumber('099')).toBe(99);
    expect(deriveWardNumber('222')).toBe(222);
    expect(deriveWardNumber('W-15')).toBe(15);
    expect(deriveWardNumber('abc')).toBeNull();
    expect(deriveWardNumber('0')).toBeNull();
  });

  it('normalizes Polygon -> MultiPolygon and closes unclosed rings', () => {
    const res = normalizeGeometry(SAMPLE_POLYGON_UNCLOSED);
    expect(res).not.toBeNull();
    expect(res!.wasPolygonConverted).toBe(true);
    expect(res!.ringsFixed).toBe(1);
    expect(res!.geometry.type).toBe('MultiPolygon');
    const ring = res!.geometry.coordinates[0][0];
    expect(ring).toHaveLength(5);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
  });

  it('resolves duplicate (ulbcode, wardcode) pairs keeping APPROVED then latest updateddate', () => {
    const fc = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {
            ulbcode: '803839',
            ulbname: 'Ulb A',
            districtname: 'Dist A',
            districtcode: '601',
            wardcode: '12',
            wardname: 'Old Approved',
            status: 'APPROVED',
            updateddate: 1675075031000,
          },
          geometry: SAMPLE_POLYGON_UNCLOSED,
        },
        {
          type: 'Feature',
          properties: {
            ulbcode: '803839',
            ulbname: 'Ulb A',
            districtname: 'Dist A',
            districtcode: '601',
            wardcode: '12',
            wardname: 'Latest Approved',
            status: 'APPROVED',
            updateddate: 1675076996000,
          },
          geometry: SAMPLE_POLYGON_UNCLOSED,
        },
        {
          type: 'Feature',
          properties: {
            ulbcode: '803452',
            ulbname: 'Ulb B',
            districtname: 'Dist B',
            districtcode: '602',
            wardcode: '12',
            wardname: 'Rejected Newer',
            status: 'REJECTED',
            updateddate: 1999999999000,
          },
          geometry: SAMPLE_POLYGON_UNCLOSED,
        },
        {
          type: 'Feature',
          properties: {
            ulbcode: '803452',
            ulbname: 'Ulb B',
            districtname: 'Dist B',
            districtcode: '602',
            wardcode: '12',
            wardname: 'Approved Winner',
            status: 'APPROVED',
            updateddate: 1731398051000,
          },
          geometry: SAMPLE_POLYGON_UNCLOSED,
        },
        {
          type: 'Feature',
          properties: {
            ulbcode: '803339',
            ulbname: 'Chennai',
            districtname: 'Chennai',
            districtcode: '603',
            wardcode: '99',
            wardname: 'Ward 99',
            status: 'APPROVED',
          },
          geometry: SAMPLE_POLYGON_UNCLOSED,
        },
        {
          type: 'Feature',
          properties: {
            ulbcode: '803999',
            ulbname: 'Ulb C',
            districtname: 'Dist C',
            districtcode: '604',
            wardcode: '5',
            wardname: 'Standalone Rejected',
            status: 'REJECTED',
          },
          geometry: SAMPLE_POLYGON_UNCLOSED,
        },
      ],
    };

    const dedup = deduplicateFeatures(fc.features);
    expect(dedup.uniqueCandidates).toHaveLength(4);
    expect(dedup.duplicateSkipped).toHaveLength(2);

    const plan = prepareImportPlan(fc);
    expect(plan.ulbs).toHaveLength(3);
    expect(plan.wards).toHaveLength(3);
    expect(plan.wards.find((w) => w.ulbCode === '803839')?.name).toBe('Latest Approved');
    expect(plan.wards.find((w) => w.ulbCode === '803452')?.name).toBe('Approved Winner');
    expect(plan.wards.find((w) => w.ulbCode === '803339')?.wardNumber).toBe(99);
    expect(plan.skipped.some((s) => s.reason === 'REJECTED_STATUS')).toBe(true);

    const planWithRejected = prepareImportPlan(fc, { includeRejected: true });
    expect(planWithRejected.wards).toHaveLength(4);
  });

  it('builds deterministic batched transactional idempotent SQL with ON CONFLICT upserts', () => {
    const features = Array.from({ length: 1200 }, (_, i) => ({
      type: 'Feature',
      properties: {
        ulbcode: '803339',
        ulbname: 'Chennai',
        districtname: 'Chennai',
        districtcode: '603',
        wardcode: String(i + 1),
        wardname: `Ward ${i + 1}/Td & Gt;`,
        status: 'APPROVED',
      },
      geometry: SAMPLE_POLYGON_UNCLOSED,
    }));

    const planA = prepareImportPlan({ type: 'FeatureCollection', features });
    const planB = prepareImportPlan({ type: 'FeatureCollection', features });
    const sqlA = buildImportSql(planA, 500);
    const sqlB = buildImportSql(planB, 500);

    expect(sqlA).toBe(sqlB);
    expect(sqlA).toContain('BEGIN;');
    expect(sqlA).toContain('COMMIT;');
    expect(sqlA).toContain('ON CONFLICT (ulb_code) DO UPDATE');
    expect(sqlA).toContain('ON CONFLICT (ulb_id, ward_code) DO UPDATE');
    expect(sqlA).toContain('ST_MakeValid');
    expect(sqlA).toContain('-- Ward batch 1/3 (500 rows)');
    expect(sqlA).toContain('-- Ward batch 2/3 (500 rows)');
    expect(sqlA).toContain('-- Ward batch 3/3 (200 rows)');
  });

  it('imports KML-style Chennai GeoJSON features (Name/name2/id_2) safely into ULB 803339', () => {
    const kmlCollection = {
      type: 'FeatureCollection',
      name: 'wards_chennai',
      features: [
        {
          type: 'Feature',
          id: 0,
          properties: {
            Name: '\n    168\n   ',
            name2: '168\n',
            id_2: 'ID_00000\n',
          },
          geometry: SAMPLE_POLYGON_UNCLOSED,
        },
        {
          type: 'Feature',
          id: 1,
          properties: {
            Name: 'Adyar',
            name2: '170',
            id_2: 'ID_00002',
          },
          geometry: SAMPLE_POLYGON_UNCLOSED,
        },
      ],
    };

    const plan = prepareImportPlan(kmlCollection);
    expect(plan.skipped).toHaveLength(0);
    expect(plan.ulbs).toHaveLength(1);
    expect(plan.ulbs[0]).toMatchObject({ ulbCode: '803339', name: 'Chennai', districtName: 'Chennai', districtCode: '603' });
    expect(plan.wards).toHaveLength(2);
    expect(plan.wards[0]).toMatchObject({
      ulbCode: '803339',
      wardCode: '168',
      wardNumber: 168,
      name: 'Ward 168',
      sourceName: '168',
      sourceGuid: 'ID_00000',
    });
    expect(plan.wards[1]).toMatchObject({
      ulbCode: '803339',
      wardCode: '170',
      wardNumber: 170,
      name: 'Adyar',
      sourceName: 'Adyar',
      sourceGuid: 'ID_00002',
    });
  });
});
