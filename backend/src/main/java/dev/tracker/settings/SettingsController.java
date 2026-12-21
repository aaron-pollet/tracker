package dev.tracker.settings;

import dev.tracker.shared.Ids;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Synced app preferences: the active workout split and how the daily calorie target is set. */
@RestController
@RequestMapping("/api/settings")
public class SettingsController {

    static final String ACTIVE_SPLIT = "active_split";
    static final String KCAL_MODE = "kcal_mode";

    /** {@code kcalMode}: "plan" (the plan's weekly targets) or "adaptive" (estimated from your own data). */
    public record SettingsDto(@Pattern(regexp = Ids.ID) String activeSplit,
                              @Pattern(regexp = "plan|adaptive") String kcalMode) {
    }

    private final AppSettingRepository repo;

    public SettingsController(AppSettingRepository repo) {
        this.repo = repo;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public SettingsDto get() {
        return new SettingsDto(read(ACTIVE_SPLIT), read(KCAL_MODE));
    }

    /** Fields left null are not changed. */
    @PutMapping
    @Transactional
    public SettingsDto put(@Valid @RequestBody SettingsDto body) {
        write(ACTIVE_SPLIT, body.activeSplit());
        write(KCAL_MODE, body.kcalMode());
        return get();
    }

    private String read(String name) {
        return repo.findById(name).map(AppSetting::getValue).orElse(null);
    }

    private void write(String name, String value) {
        if (value == null) {
            return;
        }
        AppSetting s = repo.findById(name).orElseGet(() -> new AppSetting(name));
        s.setValue(value);
        repo.save(s);
    }
}
