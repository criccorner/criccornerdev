import React from "react";
import RecycleBinScreen from "../screens/RecycleBinScreen";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import ProfileScreen from "../screens/ProfileScreen";
import EditProfileScreen from "../screens/profile/EditProfileScreen";
import AdminReportsScreen from "../screens/admin/AdminReportsScreen";
import FixContactsScreen from "../screens/FixContactsScreen";
import ThemeScreen from "../screens/ThemeScreen";
import ImportLocalScreen from "../screens/ImportLocalScreen";
import FeedbackScreen from "../screens/profile/FeedbackScreen";
import MyFeedbackScreen from "../screens/profile/MyFeedbackScreen";
import AdminHomeScreen from "../screens/admin/AdminHomeScreen";
import AdminFeedbackScreen from "../screens/admin/AdminFeedbackScreen";
import AdminFeedbackDetailScreen from "../screens/admin/AdminFeedbackDetailScreen";
import AdminUsersScreen from "../screens/admin/AdminUsersScreen";
import AdminActivityScreen from "../screens/admin/AdminActivityScreen";
import AdminRecordsScreen from "../screens/admin/AdminRecordsScreen";
import AdminMyRecordsScreen from "../screens/admin/AdminMyRecordsScreen";
import AdminUserEditScreen from "../screens/admin/AdminUserEditScreen";
import AdminSponsorsScreen from "../screens/admin/AdminSponsorsScreen";
import DeleteAccountScreen from "../screens/profile/DeleteAccountScreen";
import ChangePasswordScreen from "../screens/profile/ChangePasswordScreen";
import FindScreen from "../screens/FindScreen";
import FindTeamsScreen from "../screens/FindTeamsScreen";
import FindGroundsScreen from "../screens/FindGroundsScreen";
import MarketplaceScreen from "../screens/marketplace/MarketplaceScreen";
import MarketplaceBrowseScreen from "../screens/marketplace/MarketplaceBrowseScreen";
import MarketplaceSellScreen from "../screens/marketplace/MarketplaceSellScreen";
import AdminMarketplaceScreen from "../screens/marketplace/AdminMarketplaceScreen";
import FindPlayersScreen from "../screens/FindPlayersScreen";
import FindTeamToJoinScreen from "../screens/FindTeamToJoinScreen";
import ChatListScreen from "../screens/chat/ChatListScreen";
import ChatScreen from "../screens/chat/ChatScreen";
import LegalScreen from "../screens/LegalScreen";
import HelpScreen from "../screens/HelpScreen";
import { colors } from "../utils/theme";

const Stack = createNativeStackNavigator();

const screenOptions = {
  headerStyle: { backgroundColor: colors.primary },
  headerTintColor: "#fff",
  headerTitleStyle: { fontWeight: "700" },
};

export default function ProfileStack() {
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen name="ProfileHome" component={ProfileScreen} options={{ headerShown: false }} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ title: "Edit Profile" }} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} options={{ title: "Change Password" }} />
      <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} options={{ title: "Delete Account" }} />
      <Stack.Screen name="Find" component={FindScreen} options={{ title: "Find" }} />
      <Stack.Screen name="FindTeams" component={FindTeamsScreen} options={{ title: "Available Teams" }} />
      <Stack.Screen name="FindGrounds" component={FindGroundsScreen} options={{ title: "Available Grounds" }} />
      <Stack.Screen name="Marketplace" component={MarketplaceScreen} options={{ title: "Cricket Marketplace" }} />
      <Stack.Screen name="MarketplaceBrowse" component={MarketplaceBrowseScreen} options={{ title: "Available Cricket Marketplace" }} />
      <Stack.Screen name="MarketplaceSell" component={MarketplaceSellScreen} options={{ title: "Sell" }} />
      <Stack.Screen name="AdminMarketplace" component={AdminMarketplaceScreen} options={{ title: "Marketplace Requests" }} />
      <Stack.Screen name="FindPlayers" component={FindPlayersScreen} options={{ title: "Looking for a player" }} />
      <Stack.Screen name="FindTeamToJoin" component={FindTeamToJoinScreen} options={{ title: "A team to join" }} />
      <Stack.Screen name="ChatList" component={ChatListScreen} options={{ title: "Messages" }} />
      <Stack.Screen name="Chat" component={ChatScreen} options={{ title: "Chat" }} />
      <Stack.Screen name="Legal" component={LegalScreen} options={{ title: "Terms & Copyright" }} />
      <Stack.Screen name="Help" component={HelpScreen} options={{ title: "Help" }} />
      <Stack.Screen name="Theme" component={ThemeScreen} options={{ title: "App Theme" }} />
      <Stack.Screen name="ImportLocal" component={ImportLocalScreen} options={{ title: "Upload Data From This Phone" }} />
      <Stack.Screen name="AdminReports" component={AdminReportsScreen} options={{ title: "Reports" }} />
      <Stack.Screen name="FixContacts" component={FixContactsScreen} options={{ title: "Fix Duplicate Contacts" }} />
      <Stack.Screen name="Feedback" component={FeedbackScreen} options={{ title: "Issue / Suggestion" }} />
      <Stack.Screen name="RecycleBin" component={RecycleBinScreen} options={{ title: "Recycle Bin (30 days)" }} />
      <Stack.Screen name="MyFeedback" component={MyFeedbackScreen} options={{ title: "My Submissions" }} />
      <Stack.Screen name="AdminHome" component={AdminHomeScreen} options={{ title: "Admin Panel" }} />
      <Stack.Screen name="AdminFeedback" component={AdminFeedbackScreen} options={{ title: "Issues & Suggestions" }} />
      <Stack.Screen name="AdminFeedbackDetail" component={AdminFeedbackDetailScreen} options={{ title: "Review" }} />
      <Stack.Screen name="AdminSponsors" component={AdminSponsorsScreen} options={{ title: "App Sponsors" }} />
      <Stack.Screen name="AdminUsers" component={AdminUsersScreen} options={{ title: "Registered Users" }} />
      <Stack.Screen name="AdminRecords" component={AdminRecordsScreen} options={{ title: "All Records" }} />
      <Stack.Screen name="AdminMyRecords" component={AdminMyRecordsScreen} options={{ title: "What I Created" }} />
      <Stack.Screen name="AdminActivity" component={AdminActivityScreen} options={{ title: "Login & Activity Log" }} />
      <Stack.Screen name="AdminUserEdit" component={AdminUserEditScreen} options={{ title: "Edit User" }} />
    </Stack.Navigator>
  );
}
