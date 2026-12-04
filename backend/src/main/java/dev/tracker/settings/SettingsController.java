package dev.tracker.settings;

import dev.tracker.day.DayDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Synced app preferences. Currently just the active workout split. */
@RestController
@RequestMapping("/api/settings")
public class SettingsController {

    static final String ACTIVE_SPLIT = "active_split";

    public record SettingsDto(@Pattern(regexp = DayDto.ID) String activeSplit) {
    }

    private final AppSettingRepository repo;

    public SettingsController(AppSettingRepository repo) {
        this.repo = repo;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public SettingsDto get() {
        return new SettingsDto(repo.findById(ACTIVE_SPLIT).map(AppSetting::getValue).orElse(null));
    }

    /** Fields left null are not changed. */
    @PutMapping
    @Transactional
    public SettingsDto put(@Valid @RequestBody SettingsDto body) {
        if (body.activeSplit() != null) {
            AppSetting s = repo.findById(ACTIVE_SPLIT).orElseGet(() -> new AppSetting(ACTIVE_SPLIT));
            s.setValue(body.activeSplit());
            repo.save(s);
        }
        return get();
    }
}
