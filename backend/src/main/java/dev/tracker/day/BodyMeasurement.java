package dev.tracker.day;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;

/** One body measurement (cm) logged on a day. */
@Entity
@Table(name = "body_measurement")
public class BodyMeasurement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "day_date")
    private DayLog day;

    @Column(nullable = false)
    private String part;

    @Column(nullable = false)
    private BigDecimal cm;

    protected BodyMeasurement() {
    }

    public BodyMeasurement(DayLog day, String part, BigDecimal cm) {
        this.day = day;
        this.part = part;
        this.cm = cm;
    }

    public String getPart() { return part; }
    public BigDecimal getCm() { return cm; }
    public void setCm(BigDecimal cm) { this.cm = cm; }
}
