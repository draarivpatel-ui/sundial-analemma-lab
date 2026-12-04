// SundialAnalemmaLab - Equation-of-Time Equatorial & Horizontal Sundial CAD Kit
// OpenSCAD 2021.01 companion model. Units: millimeters, angles: degrees.

/* [Observer and print rules] */
latitude = 45; // [-66.5:0.5:66.5]
part = "all"; // [all,plate,gnomon,cradle,plaque]
clearance = 0.35; // minimum FDM clearance
wall_minimum = 2.4; // minimum structural wall

/* [Dial plate] */
plate_width = 100;
plate_depth = 66;
plate_thickness = 5;
groove_width = 1.2;
groove_depth = 1.1;
hub_radius = 6;

/* [Gnomon and cradle] */
gnomon_length = 64;
gnomon_thickness = 3;
cradle_width = 60;
cradle_height = 34;
cradle_thickness = 3;
detent_radius = 2.4;

/* [Analemma plaque] */
plaque_width = 52;
plaque_depth = 38;
plaque_thickness = 4.5;
emboss_height = 1.0;

$fn = 32;
pi = 3.141592653589793;

// Quadrant-safe evaluation of tan(theta_H)=sin(phi)tan(15 degrees H).
function hour_angle(h) = atan2(sin(latitude) * sin(15 * h), cos(15 * h));
function gamma(day) = (360 / 365) * (day - 1);
function declination(day) = (180 / pi) * (
  0.006918
  - 0.399912 * cos(gamma(day))
  + 0.070257 * sin(gamma(day))
  - 0.006758 * cos(2 * gamma(day))
  + 0.000907 * sin(2 * gamma(day))
  - 0.002697 * cos(3 * gamma(day))
  + 0.00148 * sin(3 * gamma(day))
);
function eot(day) = 229.18 * (
  0.000075
  + 0.001868 * cos(gamma(day))
  - 0.032077 * sin(gamma(day))
  - 0.014615 * cos(2 * gamma(day))
  - 0.040849 * sin(2 * gamma(day))
);
function analemma_x(day) = (eot(day) / 4) * 4.5;
function analemma_y(day) = declination(day) * 0.68;
function detent_x(angle) = 12 + ((angle - 20) / 40) * (cradle_width - 24);

module horizontal_plate() {
  ray = sqrt(plate_width * plate_width + plate_depth * plate_depth) / 2 + 4;
  difference() {
    translate([-plate_width / 2, -plate_depth / 2, 0])
      cube([plate_width, plate_depth, plate_thickness]);
    for (h = [-6:1:6]) {
      rotate([0, 0, hour_angle(h)])
        translate([-groove_width / 2, hub_radius, plate_thickness - groove_depth])
          cube([groove_width, ray, groove_depth + 0.2]);
    }
  }
}

module gnomon_blade() {
  x_end = gnomon_length * cos(latitude);
  z_end = gnomon_length * sin(latitude);
  linear_extrude(height = gnomon_thickness)
    polygon(points = [[0, 0], [x_end, 0], [x_end, z_end]]);
}

module cradle_side() {
  linear_extrude(height = cradle_thickness)
    difference() {
      polygon(points = [[0, 0], [cradle_width, 0], [cradle_width, cradle_height - 3], [0, cradle_height - 3]]);
      for (angle = [20:5:60])
        translate([detent_x(angle), cradle_height - 3])
          circle(r = detent_radius);
    }
}

module cradle_base() {
  cube([cradle_width + 2, 30, 4]);
}

module cradle_set() {
  cradle_side();
  translate([0, 36, 0]) cradle_side();
  translate([cradle_width + 6, 0, 0]) cradle_base();
}

module analemma_segment(day_a, day_b) {
  hull() {
    translate([analemma_x(day_a), analemma_y(day_a)])
      circle(r = 0.9);
    translate([analemma_x(day_b), analemma_y(day_b)])
      circle(r = 0.9);
  }
}

module analemma_emboss() {
  linear_extrude(height = emboss_height)
    union() {
      for (day = [1:1:364])
        analemma_segment(day, min(day + 1, 365));
      analemma_segment(365, 1);
    }
}

module analemma_plaque() {
  union() {
    translate([-plaque_width / 2, -plaque_depth / 2, 0])
      cube([plaque_width, plaque_depth, plaque_thickness]);
    rim = 1.4;
    translate([-plaque_width / 2, -plaque_depth / 2, plaque_thickness - 0.1])
      cube([plaque_width, rim, 0.45]);
    translate([-plaque_width / 2, plaque_depth / 2 - rim, plaque_thickness - 0.1])
      cube([plaque_width, rim, 0.45]);
    translate([-plaque_width / 2, -plaque_depth / 2 + rim, plaque_thickness - 0.1])
      cube([rim, plaque_depth - 2 * rim, 0.45]);
    translate([plaque_width / 2 - rim, -plaque_depth / 2 + rim, plaque_thickness - 0.1])
      cube([rim, plaque_depth - 2 * rim, 0.45]);
    translate([0, 0, plaque_thickness - 0.1]) analemma_emboss();
  }
}

module kit_layout() {
  translate([55, 129, 0]) horizontal_plate();
  translate([5, 6, 0]) gnomon_blade();
  translate([56, 6, 0]) cradle_side();
  translate([56, 42, 0]) cradle_side();
  translate([118, 7, 0]) cradle_base();
  translate([144, 129, 0]) analemma_plaque();
}

if (part == "all") {
  kit_layout();
} else if (part == "plate") {
  horizontal_plate();
} else if (part == "gnomon") {
  gnomon_blade();
} else if (part == "cradle") {
  cradle_set();
} else if (part == "plaque") {
  analemma_plaque();
}
