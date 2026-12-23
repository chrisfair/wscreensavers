package catalog

import "testing"

func TestBuiltinScreensaversCatalog(t *testing.T) {
	savers := BuiltinScreensavers()
	if len(savers) < 33 {
		t.Fatalf("expected at least 33 builtin screensavers, got %d", len(savers))
	}

	seen := make(map[string]bool)
	for _, s := range savers {
		if s.ID == "" || s.Name == "" || s.Category == "" {
			t.Errorf("screensaver has empty metadata: %+v", s)
		}
		if seen[s.ID] {
			t.Errorf("duplicate screensaver ID: %s", s.ID)
		}
		seen[s.ID] = true
	}
	if !seen["surface3d"] {
		t.Errorf("expected surface3d (3D Function Plotter) in builtin catalog")
	}
	if !seen["celestia"] {
		t.Errorf("expected celestia (Celestia: Solar System Tour) in builtin catalog")
	}
	if !seen["hyperdimension"] {
		t.Errorf("expected hyperdimension (4D Polytopes & Klein Manifolds) in builtin catalog")
	}
	if !seen["soroban3d"] {
		t.Errorf("expected soroban3d (3D Abacus & Roman Tabula) in builtin catalog")
	}
	if !seen["fractals3d"] {
		t.Errorf("expected fractals3d (3D Fractal Zoom & Recursive Polyhedra) in builtin catalog")
	}
	if !seen["ameswindow"] {
		t.Errorf("expected ameswindow (Ames Window Optical Illusion) in builtin catalog")
	}
	if !seen["dnd5edice"] {
		t.Errorf("expected dnd5edice (5e Tabletop Dice & Battle Mat) in builtin catalog")
	}
	if !seen["zourcegit"] {
		t.Errorf("expected zourcegit (Zource: Git Self-Hosting History) in builtin catalog")
	}
	if !seen["sculptures3d"] {
		t.Errorf("expected sculptures3d (Classical Sculptures Gallery (3D)) in builtin catalog")
	}
	if !seen["classicmates"] {
		t.Errorf("expected classicmates (Classic Checkmates) in builtin catalog")
	}
	if !seen["polyhedralife"] {
		t.Errorf("expected polyhedralife (Platonic Life 3D) in builtin catalog")
	}
	if !seen["antfarm"] {
		t.Errorf("expected antfarm (Classic Ant Farm) in builtin catalog")
	}
}

func TestSafeForWorkFilter(t *testing.T) {
	flagged := []string{
		"handsy", "xss_handsy", "XSS_WEBCOLLAGE",
		"barcode", "xss_barcode", "glsnake", "xss_glsnake",
		"xss_bsod", "XSS_BSOD", "xss_sonar", "xss_molecule",
	}
	for _, id := range flagged {
		if !IsNSFW(id) {
			t.Fatalf("expected %s to be flagged NSFW", id)
		}
	}
	clean := []string{"glmatrix", "sculptures3d", "bsod", "sonar", "molecule"}
	for _, id := range clean {
		if IsNSFW(id) {
			t.Fatalf("expected %s to be safe for work", id)
		}
		if reason := NSFWReason(id); reason != "" {
			t.Fatalf("expected empty NSFWReason for %s, got %q", id, reason)
		}
	}
	for _, id := range []string{"xss_handsy", "xss_bsod", "xss_barcode", "xss_glsnake", "xss_sonar", "xss_molecule"} {
		if NSFWReason(id) == "" {
			t.Fatalf("expected non-empty reason for %s", id)
		}
	}
	ids := FilterSafeForWorkIDs(
		[]string{"glmatrix", "xss_handsy", "xss_webcollage", "xss_bsod", "bsod", "xss_barcode", "xss_glsnake", "xss_sonar", "sonar", "xss_molecule", "molecule", "flurry"},
		true,
	)
	expected := []string{"glmatrix", "bsod", "sonar", "molecule", "flurry"}
	if len(ids) != len(expected) {
		t.Fatalf("unexpected filtered IDs: got %v, want %v", ids, expected)
	}
	for i := range expected {
		if ids[i] != expected[i] {
			t.Fatalf("unexpected filtered IDs: got %v, want %v", ids, expected)
		}
	}
	raw := FilterSafeForWorkIDs([]string{"glmatrix", "xss_handsy", "xss_bsod"}, false)
	if len(raw) != 3 {
		t.Fatalf("expected unfiltered IDs when safeForWork=false")
	}
	if got := FilterSafeForWorkSavers(nil, true); len(got) != 0 {
		t.Fatalf("expected empty slice when filtering nil savers, got %d", len(got))
	}
	if got := FilterSafeForWorkIDs(nil, true); len(got) != 0 {
		t.Fatalf("expected empty slice when filtering nil IDs, got %d", len(got))
	}
}
