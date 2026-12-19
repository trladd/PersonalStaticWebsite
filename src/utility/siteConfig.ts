import React from "react";
import Numeronym from "../components/sideProjects/numeronym/Numeronym";
import About from "../components/sideProjects/about/About";
import SiteDebugTools from "../components/sideProjects/siteDebugTools/SiteDebugTools";
import CarCost from "../components/sideProjects/carCost/CarCost";
import TrueCostToDriveEmbed from "../components/sideProjects/trueCostToDrive/TrueCostToDriveEmbed";
import RoadTrips from "../components/sideProjects/roadTrips/RoadTrips";
import MortgagePayoff from "../components/sideProjects/mortgagePayoff/MortgagePayoff";
import Sparkleberry from "../components/sideProjects/sparkleberry/Sparkleberry";

interface ComponentWithNavWrapperRefProps {
  navWrapperRef: React.RefObject<HTMLDivElement>;
}

type ComponentWithNavWrapperRef = React.FC<ComponentWithNavWrapperRefProps>;

const socialLinks: { link: string; image: string; label: string }[] = [
  {
    link: "https://www.linkedin.com/in/trevarladd",
    image: "/images/linkedin.png",
    label: "LinkedIn",
  },
  {
    link: "https://github.com/trladd/",
    image: "/images/github.png",
    label: "GitHub",
  },
  {
    link: "https://www.facebook.com/trevor.ladd.71",
    image: "/images/facebook.png",
    label: "Facebook",
  },
  {
    link: "https://www.instagram.com/trevarladd/",
    image: "/images/instagram.png",
    label: "Instagram",
  },
];

const skills: { title: string; list: { name: string; rating: number }[] }[] = [
  {
    title: "Technology",
    list: [
      { name: "JavaScript / TypeScript", rating: 5 },
      { name: "Node.js", rating: 4 },
      { name: "React", rating: 4 },
      { name: "Lightning Web Components", rating: 5 },
      { name: "Java", rating: 4 },
      { name: "Salesforce Marketing Cloud", rating: 4 },
      { name: "Pega Platform", rating: 4 },
      { name: "MarkLogic / NoSQL", rating: 4 },
      { name: "Jest", rating: 5 },
      { name: "AWS", rating: 3 },
      { name: "Azure", rating: 1 },
      { name: "MongoDB", rating: 2 },
      { name: "C++", rating: 2 },
    ],
  },
  {
    title: "Soft Skills",
    list: [
      { name: "Technical Leadership", rating: 5 },
      { name: "Software Engineering", rating: 5 },
      { name: "Agile Practices", rating: 5 },
      { name: "Educating Others", rating: 4 },
      { name: "Continuous Learning", rating: 4 },
    ],
  },
  {
    title: "Miscellaneous",
    list: [
      { name: "Automotive", rating: 5 },
      { name: "Plumbing", rating: 4 },
      { name: "Electrical", rating: 4 },
      { name: "Carpentry", rating: 3 },
      { name: "Cooking", rating: 1 },
      { name: "Gardening", rating: 3 },
      { name: "Home Repair", rating: 5 },
      { name: "Music", rating: 0 },
    ],
  },
];

const sideProjects: {
  link: string;
  label: string;
  icon?: string;
  iconImage?: string;
  component: ComponentWithNavWrapperRef;
}[] = [
  {
    link: "/sideProjects/about",
    label: "About This Site",
    icon: "info_outline",
    component: About as ComponentWithNavWrapperRef,
  },
  {
    link: "/sideProjects/trueCostToDrive",
    label: "TrueCostToDrive.com",
    iconImage: "/images/tctd_square_logo.png",
    component: TrueCostToDriveEmbed as ComponentWithNavWrapperRef,
  },
  {
    link: "/sideProjects/carCost",
    label: "Car Cost Calculator",
    icon: "directions_car",
    component: CarCost as ComponentWithNavWrapperRef,
  },
  {
    link: "/sideProjects/sparkleberry/index.html",
    label: "Sparkleberry Kingdom",
    icon: "videogame_asset",
    component: Sparkleberry as ComponentWithNavWrapperRef,
  },
  {
    link: "/sideProjects/roadTrips",
    label: "Road Trip Atlas",
    icon: "map",
    component: RoadTrips as ComponentWithNavWrapperRef,
  },
  {
    link: "/sideProjects/mortgagePayoff",
    label: "Mortgage Payoff Calculator",
    icon: "home",
    component: MortgagePayoff as ComponentWithNavWrapperRef,
  },
  {
    link: "/sideProjects/numeronym",
    label: "Numeronym Converter",
    icon: "shuffle",
    component: Numeronym as ComponentWithNavWrapperRef,
  },
  {
    link: "/sideProjects/siteDebugTools",
    label: "Site Debug Tools",
    component: SiteDebugTools as ComponentWithNavWrapperRef,
  },
];

const siteConfig = {
  socialLinks,
  skills,
  sideProjects,
};

export { siteConfig };
